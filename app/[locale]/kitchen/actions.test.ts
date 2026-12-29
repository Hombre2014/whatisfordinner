// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IDLE_CORRECTION_STATE } from '@/lib/kitchen/correction-form-state';
import { EMPTY_STORAGE_FORM_STATE } from '@/lib/kitchen/storage-form-state';

const mocks = vi.hoisted(() => ({
  requireCurrentUser: vi.fn(),
  saveStorageItem: vi.fn(),
  removeStorageItem: vi.fn(),
  saveCorrection: vi.fn(),
  revalidatePath: vi.fn(),
  saveEquipment: vi.fn(),
  addEquipment: vi.fn(),
  removeEquipment: vi.fn(),
  lookupBarcode: vi.fn(),
}));
vi.mock('@/lib/barcode/lookup', () => ({
  lookupBarcode: mocks.lookupBarcode,
}));
vi.mock('@/lib/equipment/equipment-save', () => ({
  saveEquipment: mocks.saveEquipment,
  addEquipment: mocks.addEquipment,
  removeEquipment: mocks.removeEquipment,
}));

vi.mock('@/lib/users/require-user', () => ({
  requireCurrentUser: mocks.requireCurrentUser,
}));
vi.mock('@/lib/kitchen/storage-save', () => ({
  saveStorageItem: mocks.saveStorageItem,
  removeStorageItem: mocks.removeStorageItem,
}));
vi.mock('@/lib/kitchen/correction-save', () => ({
  saveCorrection: mocks.saveCorrection,
}));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));

const {
  addEquipmentAction,
  correctLineAction,
  deleteStorageItemAction,
  lookupBarcodeAction,
  removeEquipmentAction,
  saveEquipmentAction,
  saveStorageItemAction,
} = await import('./actions');

const form = () => {
  const data = new FormData();
  data.set('locale', 'bg');
  return data;
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.requireCurrentUser.mockResolvedValue({ id: 'user-1' });
});

describe('authentication', () => {
  it.each([
    ['save', () => saveStorageItemAction(EMPTY_STORAGE_FORM_STATE, form())],
    ['delete', () => deleteStorageItemAction(null, form())],
    ['correct', () => correctLineAction(IDLE_CORRECTION_STATE, form())],
  ])('%s does nothing without a signed-in user', async (_name, run) => {
    mocks.requireCurrentUser.mockRejectedValue(new Error('signed out'));

    await expect(run()).rejects.toThrow('signed out');
    expect(mocks.saveStorageItem).not.toHaveBeenCalled();
    expect(mocks.removeStorageItem).not.toHaveBeenCalled();
    expect(mocks.saveCorrection).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});

describe('lookupBarcodeAction', () => {
  it('looks up for the signed-in user', async () => {
    await lookupBarcodeAction('96385074', 'xx');

    expect(mocks.lookupBarcode).toHaveBeenCalledWith(
      'user-1',
      '96385074',
      'en'
    );
  });

  it('does nothing without a signed-in user', async () => {
    mocks.requireCurrentUser.mockRejectedValue(new Error('signed out'));

    await expect(lookupBarcodeAction('96385074', 'en')).rejects.toThrow();
    expect(mocks.lookupBarcode).not.toHaveBeenCalled();
  });
});

describe('saveStorageItemAction', () => {
  it('saves for the signed-in user and refreshes the localized page', async () => {
    mocks.saveStorageItem.mockResolvedValue({ saved: true });
    const data = form();

    await saveStorageItemAction(EMPTY_STORAGE_FORM_STATE, data);

    expect(mocks.saveStorageItem).toHaveBeenCalledWith(
      'user-1',
      data,
      EMPTY_STORAGE_FORM_STATE,
      'bg'
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/bg/kitchen');
  });

  it('returns a failed save without refreshing', async () => {
    mocks.saveStorageItem.mockResolvedValue({ saved: false });

    await expect(
      saveStorageItemAction(EMPTY_STORAGE_FORM_STATE, form())
    ).resolves.toEqual({ saved: false });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});

describe('deleteStorageItemAction', () => {
  it.each([
    [true, { ok: true }],
    [false, { ok: false, error: 'notFound' }],
  ])('answers and refreshes when removed is %s', async (removed, result) => {
    mocks.removeStorageItem.mockResolvedValue(removed);

    await expect(deleteStorageItemAction(null, form())).resolves.toEqual(
      result
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/bg/kitchen');
  });

  it('reports a failure without its details', async () => {
    mocks.removeStorageItem.mockRejectedValue(new Error('secret'));

    await expect(deleteStorageItemAction(null, form())).resolves.toEqual({
      ok: false,
      error: 'deleteFailed',
    });
  });
});

describe('correctLineAction', () => {
  it('refreshes both localized pages after a link', async () => {
    mocks.saveCorrection.mockResolvedValue({ attempt: 1, status: 'saved' });

    await correctLineAction(IDLE_CORRECTION_STATE, form());

    expect(mocks.revalidatePath).toHaveBeenCalledWith(
      '/bg/kitchen/corrections'
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/bg/kitchen');
  });

  it('refreshes nothing when the line was not linked', async () => {
    mocks.saveCorrection.mockResolvedValue({ attempt: 1, status: 'failed' });

    await correctLineAction(IDLE_CORRECTION_STATE, form());

    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});

describe('equipment actions', () => {
  it.each([
    ['save', () => saveEquipmentAction(null, form())],
    ['add', () => addEquipmentAction(null, form())],
    ['remove', () => removeEquipmentAction(null, form())],
  ])('%s does nothing without a signed-in user', async (_name, run) => {
    mocks.requireCurrentUser.mockRejectedValue(new Error('signed out'));

    await expect(run()).rejects.toThrow('signed out');
    expect(mocks.saveEquipment).not.toHaveBeenCalled();
    expect(mocks.addEquipment).not.toHaveBeenCalled();
    expect(mocks.removeEquipment).not.toHaveBeenCalled();
  });

  it('refreshes after a change', async () => {
    mocks.saveEquipment.mockResolvedValue({ ok: true });
    mocks.addEquipment.mockResolvedValue({ attempt: 1, error: null, name: '' });
    mocks.removeEquipment.mockResolvedValue({ ok: true });

    await saveEquipmentAction(null, form());
    await addEquipmentAction(null, form());
    await removeEquipmentAction(null, form());

    expect(mocks.revalidatePath).toHaveBeenCalledTimes(3);
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/bg/kitchen');
    expect(mocks.saveEquipment).toHaveBeenCalledWith(
      'user-1',
      expect.any(FormData)
    );
  });

  it('does not refresh when nothing was saved or added', async () => {
    mocks.saveEquipment.mockResolvedValue({ ok: false, error: 'saveFailed' });
    mocks.addEquipment.mockResolvedValue({
      attempt: 1,
      error: 'exists',
      name: 'Wok',
    });

    await saveEquipmentAction(null, form());
    await addEquipmentAction(null, form());

    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});
