import { describe, expect, it } from 'vitest';
import { SEED_INGREDIENTS } from './seed-data';
import { INGREDIENT_CATEGORIES, categoryOf, isStapleKey } from './seed-meta';

describe('seed categories', () => {
  it('gives every starter ingredient a category, and only one', () => {
    const seen = new Map<string, number>();
    for (const category of INGREDIENT_CATEGORIES) {
      for (const key of seedKeysIn(category)) {
        seen.set(key, (seen.get(key) ?? 0) + 1);
      }
    }
    const missing = SEED_INGREDIENTS.map(item => item.key).filter(
      key => !seen.has(key)
    );
    const repeated = [...seen].filter(([, count]) => count > 1);

    expect(missing).toEqual([]);
    expect(repeated).toEqual([]);
  });

  it('falls back to other for an unknown key', () => {
    expect(categoryOf('no-such-ingredient')).toBe('other');
    expect(categoryOf('chicken-breast')).toBe('meat');
  });

  it('marks the usual staples and nothing else of the common list', () => {
    expect(isStapleKey('salt')).toBe(true);
    expect(isStapleKey('water')).toBe(true);
    expect(isStapleKey('chicken-breast')).toBe(false);
  });
});

/** The keys a category lists, read back through `categoryOf` so the test sees the real table. */
const seedKeysIn = (category: string): string[] =>
  SEED_INGREDIENTS.map(item => item.key).filter(
    key => categoryOf(key) === category
  );
