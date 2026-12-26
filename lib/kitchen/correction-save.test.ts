// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const corrections = vi.hoisted(() => ({ correctLine: vi.fn() }));
vi.mock('./corrections', () => corrections);

const { IDLE_CORRECTION_STATE, saveCorrection } =
  await import('./correction-save');

const RECIPE = '0b9f5d7e-2d3a-4c36-9b1e-6f4a8c1d2e3f';
const INGREDIENT = '7c1f2a3b-4d5e-4f60-8a71-92b3c4d5e6f7';

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
};
const valid = {
  recipeId: RECIPE,
  position: '3',
  originalText: '2 onions',
  ingredientId: INGREDIENT,
  teach: 'on',
};

beforeEach(() => {
  vi.resetAllMocks();
  corrections.correctLine.mockResolvedValue(true);
});

describe('saveCorrection', () => {
  it('links the line, teaching the name when asked', async () => {
    const state = await saveCorrection(
      'user-1',
      form(valid),
      IDLE_CORRECTION_STATE
    );

    expect(state).toEqual({ attempt: 1, status: 'saved' });
    expect(corrections.correctLine).toHaveBeenCalledWith(
      'user-1',
      RECIPE,
      3,
      '2 onions',
      INGREDIENT,
      true
    );
  });

  it('does not teach when the box is not ticked', async () => {
    await saveCorrection(
      'user-1',
      form({
        recipeId: RECIPE,
        position: '3',
        originalText: '2 onions',
        ingredientId: INGREDIENT,
      }),
      IDLE_CORRECTION_STATE
    );

    expect(corrections.correctLine).toHaveBeenCalledWith(
      'user-1',
      RECIPE,
      3,
      '2 onions',
      INGREDIENT,
      false
    );
  });

  it('reports a line that is not the user’s', async () => {
    corrections.correctLine.mockResolvedValue(false);

    await expect(
      saveCorrection('user-1', form(valid), IDLE_CORRECTION_STATE)
    ).resolves.toMatchObject({
      status: 'notFound',
    });
  });

  it.each([
    { ...valid, position: '-1' },
    { ...valid, position: '1.5' },
    { ...valid, ingredientId: 'nope' },
    { ...valid, recipeId: undefined },
    { ...valid, recipeId: 'nope' },
    { ...valid, teach: 'yes' },
    { ...valid, position: '1234567' },
  ])('refuses a malformed submit before any change', async fields => {
    const data = new FormData();
    for (const [key, value] of Object.entries(fields)) {
      if (value !== undefined) data.set(key, value);
    }

    await expect(
      saveCorrection('user-1', data, IDLE_CORRECTION_STATE)
    ).resolves.toMatchObject({
      status: 'invalid',
    });
    expect(corrections.correctLine).not.toHaveBeenCalled();
  });

  it('reports a failure without the details', async () => {
    corrections.correctLine.mockRejectedValue(new Error('secret detail'));

    const state = await saveCorrection(
      'user-1',
      form(valid),
      IDLE_CORRECTION_STATE
    );

    expect(state.status).toBe('failed');
    expect(JSON.stringify(state)).not.toContain('secret');
  });
});
