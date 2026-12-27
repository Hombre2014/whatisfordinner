// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = vi.hoisted(() => ({
  addCustomEquipment: vi.fn(),
  removeCustomEquipment: vi.fn(),
  setStandardEquipment: vi.fn(),
}));
vi.mock('./user-equipment', () => store);

const { addEquipment, removeEquipment, saveEquipment } =
  await import('./equipment-save');

const ID = '0b9f5d7e-2d3a-4c36-9b1e-6f4a8c1d2e3f';
const form = (name: string, ...values: (string | Blob)[]) => {
  const data = new FormData();
  for (const value of values) data.append(name, value);
  return data;
};

beforeEach(() => {
  vi.resetAllMocks();
  store.addCustomEquipment.mockResolvedValue('added');
  store.removeCustomEquipment.mockResolvedValue(true);
});

describe('saveEquipment', () => {
  it('saves each ticked item once', async () => {
    await expect(
      saveEquipment('user-1', form('equipment', 'oven', 'oven', 'grill'))
    ).resolves.toEqual({ ok: true });
    expect(store.setStandardEquipment).toHaveBeenCalledWith('user-1', [
      'oven',
      'grill',
    ]);
  });

  it('refuses a value that is not on the list', async () => {
    await expect(
      saveEquipment('user-1', form('equipment', 'anvil'))
    ).resolves.toEqual({ ok: false, error: 'invalid' });
    expect(store.setStandardEquipment).not.toHaveBeenCalled();
  });

  it('reports a failed save', async () => {
    store.setStandardEquipment.mockRejectedValue(new Error('secret'));

    await expect(
      saveEquipment('user-1', form('equipment', 'oven'))
    ).resolves.toEqual({ ok: false, error: 'saveFailed', keys: ['oven'] });
  });
});

describe('addEquipment', () => {
  it('adds the trimmed name and clears the field', async () => {
    await expect(
      addEquipment('user-1', form('name', '  Wok '), null)
    ).resolves.toEqual({ attempt: 1, error: null, name: '' });
    expect(store.addCustomEquipment).toHaveBeenCalledWith('user-1', 'Wok');
  });

  it.each(['', 'x'.repeat(51)])('refuses the name "%s"', async name => {
    await expect(
      addEquipment('user-1', form('name', name), null)
    ).resolves.toMatchObject({ error: 'invalid', name });
    expect(store.addCustomEquipment).not.toHaveBeenCalled();
  });

  it('refuses a file as a name', async () => {
    await expect(
      addEquipment('user-1', form('name', new File(['x'], 'x.txt')), null)
    ).resolves.toMatchObject({ error: 'invalid' });
  });

  it.each(['exists', 'full'])('keeps the name when it %s', async outcome => {
    store.addCustomEquipment.mockResolvedValue(outcome);

    await expect(
      addEquipment('user-1', form('name', 'Wok'), {
        attempt: 1,
        error: null,
        name: '',
      })
    ).resolves.toEqual({ attempt: 2, error: outcome, name: 'Wok' });
  });

  it('reports a failed save', async () => {
    store.addCustomEquipment.mockRejectedValue(new Error('secret'));

    await expect(
      addEquipment('user-1', form('name', 'Wok'), null)
    ).resolves.toMatchObject({ error: 'saveFailed' });
  });
});

describe('removeEquipment', () => {
  it('removes the named item of the user', async () => {
    await expect(removeEquipment('user-1', form('id', ID))).resolves.toEqual({
      ok: true,
    });
    expect(store.removeCustomEquipment).toHaveBeenCalledWith('user-1', ID);
  });

  it('answers not found for a bad or foreign id', async () => {
    store.removeCustomEquipment.mockResolvedValue(false);

    for (const id of ['nope', ID]) {
      await expect(removeEquipment('user-1', form('id', id))).resolves.toEqual({
        ok: false,
        error: 'notFound',
      });
    }
  });

  it('reports a failed removal', async () => {
    store.removeCustomEquipment.mockRejectedValue(new Error('secret'));

    await expect(removeEquipment('user-1', form('id', ID))).resolves.toEqual({
      ok: false,
      error: 'deleteFailed',
    });
  });
});
