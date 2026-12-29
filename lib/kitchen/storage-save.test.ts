// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = vi.hoisted(() => ({
  createStorageItem: vi.fn(),
  updateStorageItem: vi.fn(),
  deleteStorageItem: vi.fn(),
}));
vi.mock('./storage-store', () => store);
const barcodes = vi.hoisted(() => ({ rememberBarcodeItem: vi.fn() }));
vi.mock('@/lib/barcode/barcode-store', () => barcodes);

const { EMPTY_STORAGE_FORM_STATE, removeStorageItem, saveStorageItem } =
  await import('./storage-save');

const ITEM = '0b9f5d7e-2d3a-4c36-9b1e-6f4a8c1d2e3f';

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
};
const valid = {
  location: 'pantry',
  name: 'Rice',
  quantity: '2',
  unit: 'kg',
  expiresOn: '',
  ingredientId: '',
};

beforeEach(() => {
  vi.resetAllMocks();
  store.createStorageItem.mockResolvedValue('new-id');
  store.updateStorageItem.mockResolvedValue(true);
  store.deleteStorageItem.mockResolvedValue(true);
});

describe('saveStorageItem', () => {
  const save = (fields: Record<string, string>) =>
    saveStorageItem('user-1', form(fields), EMPTY_STORAGE_FORM_STATE, 'en');

  it('remembers what was saved for a scanned barcode', async () => {
    await save({ ...valid, barcode: '96385074' });

    expect(barcodes.rememberBarcodeItem).toHaveBeenCalledWith(
      'user-1',
      '96385074',
      expect.objectContaining({ name: 'Rice', quantity: 2 })
    );
  });

  it.each([{}, { barcode: 'abc' }, { barcode: '96385074', id: ITEM }] as Record<
    string,
    string
  >[])('remembers nothing for %o', async extra => {
    await save({ ...valid, ...extra });

    expect(barcodes.rememberBarcodeItem).not.toHaveBeenCalled();
  });

  it('keeps the item saved when remembering fails', async () => {
    barcodes.rememberBarcodeItem.mockRejectedValue(new Error('down'));

    await expect(
      save({ ...valid, barcode: '96385074' })
    ).resolves.toMatchObject({ saved: true });
  });

  it('creates an item and reports it saved', async () => {
    const state = await saveStorageItem(
      'user-1',
      form(valid),
      EMPTY_STORAGE_FORM_STATE,
      'en'
    );

    expect(state).toMatchObject({ attempt: 1, saved: true, formError: null });
    expect(store.createStorageItem).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({
        name: 'Rice',
        location: 'pantry',
        quantity: 2,
      }),
      'en'
    );
  });

  it('keeps the typed values and the errors when the form is wrong', async () => {
    const state = await saveStorageItem(
      'user-1',
      form({ ...valid, name: '', quantity: 'many' }),
      EMPTY_STORAGE_FORM_STATE,
      'en'
    );

    expect(state.saved).toBe(false);
    expect(state.errors).toEqual({ name: true, quantity: true });
    expect(state.values).toMatchObject({ name: '', quantity: 'many' });
    expect(store.createStorageItem).not.toHaveBeenCalled();
  });

  it('refuses a file sent as a quantity instead of clearing it', async () => {
    const data = form({ ...valid, id: ITEM });
    data.set('quantity', new File(['x'], 'x.txt'));

    const state = await saveStorageItem(
      'user-1',
      data,
      EMPTY_STORAGE_FORM_STATE,
      'en'
    );

    expect(state).toMatchObject({ saved: false, errors: { quantity: true } });
    expect(store.updateStorageItem).not.toHaveBeenCalled();
  });

  it('changes an item when the form carries its id', async () => {
    const state = await saveStorageItem(
      'user-1',
      form({ ...valid, id: ITEM }),
      EMPTY_STORAGE_FORM_STATE,
      'bg'
    );

    expect(state.saved).toBe(true);
    expect(store.updateStorageItem).toHaveBeenCalledWith(
      'user-1',
      ITEM,
      expect.any(Object),
      'bg'
    );
    expect(store.createStorageItem).not.toHaveBeenCalled();
  });

  it('refuses an id that is not text instead of adding an item', async () => {
    const data = form(valid);
    data.set('id', new File(['x'], 'id.txt'));

    const state = await saveStorageItem(
      'user-1',
      data,
      EMPTY_STORAGE_FORM_STATE,
      'en'
    );

    expect(state).toMatchObject({ formError: 'notFound', saved: false });
    expect(store.createStorageItem).not.toHaveBeenCalled();
    expect(store.updateStorageItem).not.toHaveBeenCalled();
  });

  it('adds an item when the id is empty', async () => {
    await saveStorageItem(
      'user-1',
      form({ ...valid, id: '' }),
      EMPTY_STORAGE_FORM_STATE,
      'en'
    );

    expect(store.createStorageItem).toHaveBeenCalledTimes(1);
  });

  it('reports an item that is not the user’s as not found', async () => {
    store.updateStorageItem.mockResolvedValue(false);

    const state = await saveStorageItem(
      'user-1',
      form({ ...valid, id: ITEM }),
      EMPTY_STORAGE_FORM_STATE,
      'en'
    );

    expect(state).toMatchObject({ formError: 'notFound', saved: false });
  });

  it('reports a failed save without the details', async () => {
    store.createStorageItem.mockRejectedValue(new Error('db down: secret'));

    const state = await saveStorageItem(
      'user-1',
      form(valid),
      EMPTY_STORAGE_FORM_STATE,
      'en'
    );

    expect(state).toMatchObject({ formError: 'saveFailed', saved: false });
    expect(JSON.stringify(state)).not.toContain('secret');
  });

  it('counts the attempts so the form can be remounted', async () => {
    const first = await saveStorageItem(
      'user-1',
      form({ ...valid, name: '' }),
      EMPTY_STORAGE_FORM_STATE,
      'en'
    );
    const second = await saveStorageItem(
      'user-1',
      form({ ...valid, name: '' }),
      first,
      'en'
    );

    expect(second.attempt).toBe(2);
  });
});

describe('removeStorageItem', () => {
  it('deletes the item named in the form', async () => {
    await expect(removeStorageItem('user-1', form({ id: ITEM }))).resolves.toBe(
      true
    );
    expect(store.deleteStorageItem).toHaveBeenCalledWith('user-1', ITEM);
  });

  it('refuses a missing or malformed id without touching the store', async () => {
    await expect(removeStorageItem('user-1', form({}))).resolves.toBe(false);
    await expect(
      removeStorageItem('user-1', form({ id: 'nope' }))
    ).resolves.toBe(false);
    expect(store.deleteStorageItem).not.toHaveBeenCalled();
  });
});
