// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const holder = vi.hoisted(() => ({ select: vi.fn() }));
vi.mock('@/lib/db', () => ({
  getDb: () => ({ select: holder.select }),
}));

const { DICTIONARY_TTL_MS, getIngredientMatcher, resetIngredientMatcherCache } =
  await import('./ingredient-dictionary');

const rows = [{ ingredientId: 'salt-id', locale: 'en', name: 'salt' }];
const willLoad = () =>
  holder.select.mockReturnValue({ from: () => Promise.resolve(rows) });

describe('getIngredientMatcher', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetIngredientMatcherCache();
    holder.select.mockReset();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('builds a matcher from the names in the database', async () => {
    willLoad();
    const matcher = await getIngredientMatcher();
    expect(matcher?.match('salt', 'en')).toBe('salt-id');
  });

  it('loads once and then uses the cache', async () => {
    willLoad();
    await getIngredientMatcher();
    await getIngredientMatcher();
    expect(holder.select).toHaveBeenCalledTimes(1);
  });

  it('loads again after the cache is old', async () => {
    willLoad();
    await getIngredientMatcher();
    vi.advanceTimersByTime(DICTIONARY_TTL_MS + 1);
    await getIngredientMatcher();
    expect(holder.select).toHaveBeenCalledTimes(2);
  });

  it('gives null, and tries again next time, when loading fails', async () => {
    holder.select.mockReturnValue({
      from: () => Promise.reject(new Error('down')),
    });
    expect(await getIngredientMatcher()).toBeNull();

    willLoad();
    expect(await getIngredientMatcher()).not.toBeNull();
  });
});
