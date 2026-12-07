import { describe, expect, it } from 'vitest';
import {
  createIngredientMatcher,
  normalizeIngredientName,
} from './ingredient-matcher';
import { SEED_INGREDIENTS } from './seed-data';

describe('the seed dictionary', () => {
  it('has a good number of ingredients', () => {
    expect(SEED_INGREDIENTS.length).toBeGreaterThan(250);
  });

  it('gives every ingredient a unique kebab-case key', () => {
    const keys = SEED_INGREDIENTS.map(item => item.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const key of keys) expect(key).toMatch(/^[a-z]+(?:-[a-z]+)*$/);
  });

  it('names every ingredient in both languages', () => {
    for (const item of SEED_INGREDIENTS) {
      expect(item.en.length, `${item.key} (en)`).toBeGreaterThan(0);
      expect(item.bg.length, `${item.key} (bg)`).toBeGreaterThan(0);
    }
  });

  it('has no spelling that normalizes to nothing or is not normalized', () => {
    for (const item of SEED_INGREDIENTS) {
      for (const name of [...item.en, ...item.bg]) {
        expect(
          normalizeIngredientName(name),
          `${item.key}: "${name}"`
        ).not.toBe('');
        expect(name, `${item.key}: "${name}"`).toBe(name.toLowerCase());
      }
    }
  });

  it('keeps English names Latin and Bulgarian names Cyrillic', () => {
    for (const item of SEED_INGREDIENTS) {
      for (const name of item.en) {
        expect(name, `${item.key}: "${name}"`).not.toMatch(
          /\p{Script=Cyrillic}/u
        );
      }
      for (const name of item.bg) {
        expect(name, `${item.key}: "${name}"`).not.toMatch(/[a-z]/);
      }
    }
  });

  it('gives one spelling to one ingredient only, within a language', () => {
    for (const locale of ['en', 'bg'] as const) {
      const owner = new Map<string, string>();
      for (const item of SEED_INGREDIENTS) {
        for (const name of item[locale]) {
          const normalized = normalizeIngredientName(name);
          const previous = owner.get(normalized);
          expect(
            previous === undefined || previous === item.key,
            `${locale} "${normalized}" is both ${previous} and ${item.key}`
          ).toBe(true);
          owner.set(normalized, item.key);
        }
      }
    }
  });

  it('works with the matcher', () => {
    const matcher = createIngredientMatcher(
      SEED_INGREDIENTS.flatMap(item =>
        (['en', 'bg'] as const).flatMap(locale =>
          item[locale].map(name => ({ ingredientId: item.key, locale, name }))
        )
      )
    );
    expect(matcher.match('extra virgin olive oil', 'en')).toBe('olive-oil');
    expect(matcher.match('cloves of garlic', 'en')).toBe('garlic');
    expect(matcher.match('домати', 'bg')).toBe('tomato');
    expect(matcher.match('прясно мляко', 'bg')).toBe('milk');
    expect(matcher.match('onions', 'en')).toBe('onion');
  });
});
