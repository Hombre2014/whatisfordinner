import { describe, expect, it } from 'vitest';
import { ingredientLocaleOf, placeOf } from './kitchen-query';

describe('placeOf', () => {
  it('keeps a known place', () => {
    expect(placeOf('pantry')).toBe('pantry');
    expect(placeOf('freezer')).toBe('freezer');
  });

  it('falls back to the fridge for a missing or unknown place', () => {
    expect(placeOf(undefined)).toBe('fridge');
    expect(placeOf('attic')).toBe('fridge');
  });
});

describe('ingredientLocaleOf', () => {
  it('uses Bulgarian for bg and English for anything else', () => {
    expect(ingredientLocaleOf('bg')).toBe('bg');
    expect(ingredientLocaleOf('en')).toBe('en');
    expect(ingredientLocaleOf('de')).toBe('en');
  });
});
