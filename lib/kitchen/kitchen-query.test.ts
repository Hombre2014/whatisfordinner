import { describe, expect, it } from 'vitest';
import { ingredientLocaleOf, tabOf } from './kitchen-query';

describe('tabOf', () => {
  it('keeps a known place', () => {
    expect(tabOf('pantry')).toBe('pantry');
    expect(tabOf('freezer')).toBe('freezer');
    expect(tabOf('equipment')).toBe('equipment');
  });

  it('falls back to the fridge for a missing or unknown place', () => {
    expect(tabOf(undefined)).toBe('fridge');
    expect(tabOf('attic')).toBe('fridge');
  });
});

describe('ingredientLocaleOf', () => {
  it('uses Bulgarian for bg and English for anything else', () => {
    expect(ingredientLocaleOf('bg')).toBe('bg');
    expect(ingredientLocaleOf('en')).toBe('en');
    expect(ingredientLocaleOf('de')).toBe('en');
  });
});
