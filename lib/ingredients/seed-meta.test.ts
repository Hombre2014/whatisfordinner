import { describe, expect, it } from 'vitest';
import { SEED_INGREDIENTS } from './seed-data';
import {
  INGREDIENT_CATEGORIES,
  KEYS_BY_CATEGORY,
  categoryOf,
  isStapleKey,
} from './seed-meta';

describe('seed categories', () => {
  // The raw assignments are counted, not the lookup: the lookup hides both a
  // missing key (it falls back to `other`) and a repeated key (it keeps one).
  const assignments = INGREDIENT_CATEGORIES.flatMap(
    category => KEYS_BY_CATEGORY[category]
  );

  it('assigns every starter ingredient to a category', () => {
    const assigned = new Set(assignments);
    const missing = SEED_INGREDIENTS.map(item => item.key).filter(
      key => !assigned.has(key)
    );

    expect(missing).toEqual([]);
  });

  it('assigns every starter ingredient to exactly one category', () => {
    const counts = new Map<string, number>();
    for (const key of assignments) counts.set(key, (counts.get(key) ?? 0) + 1);
    const repeated = [...counts].filter(([, count]) => count > 1);

    expect(repeated).toEqual([]);
  });

  it('assigns no key that is not in the starter list', () => {
    const known = new Set(SEED_INGREDIENTS.map(item => item.key));
    const unknown = assignments.filter(key => !known.has(key));

    expect(unknown).toEqual([]);
  });

  it('falls back to other for an unknown key', () => {
    expect(categoryOf('no-such-ingredient')).toBe('other');
    expect(categoryOf('chicken-breast')).toBe('meat');
  });

  it('marks the usual staples', () => {
    expect(isStapleKey('salt')).toBe(true);
    expect(isStapleKey('water')).toBe(true);
    expect(isStapleKey('chicken-breast')).toBe(false);
  });
});
