import { describe, expect, it } from 'vitest';
import {
  MAX_SEARCH_TERMS,
  MAX_SEARCH_TERM_LENGTH,
  NO_FILTERS,
  hasSearchOrFilters,
  libraryHref,
  parseRecipeFilters,
} from './recipe-filters';

describe('parseRecipeFilters', () => {
  it('reads no filters from an empty query', () => {
    expect(parseRecipeFilters({})).toEqual(NO_FILTERS);
  });

  it('reads every filter', () => {
    expect(
      parseRecipeFilters({
        q: 'tomato  soup',
        time: '30',
        diet: 'VeganDiet',
        cuisine: ' Italian ',
        favorites: '1',
      })
    ).toEqual({
      terms: ['tomato', 'soup'],
      maxMinutes: 30,
      diet: 'VeganDiet',
      cuisine: 'Italian',
      equipment: null,
      favoritesOnly: true,
    });
  });

  it('keeps Bulgarian words', () => {
    expect(parseRecipeFilters({ q: 'пилешки гърди' }).terms).toEqual([
      'пилешки',
      'гърди',
    ]);
  });

  it('uses no words for a blank search', () => {
    expect(parseRecipeFilters({ q: '   ' }).terms).toEqual([]);
  });

  it('uses only the first words and cuts long ones', () => {
    const many = Array.from(
      { length: MAX_SEARCH_TERMS + 3 },
      (_, i) => `w${i}`
    );
    expect(parseRecipeFilters({ q: many.join(' ') }).terms).toEqual(
      many.slice(0, MAX_SEARCH_TERMS)
    );

    const long = 'x'.repeat(MAX_SEARCH_TERM_LENGTH + 20);
    expect(parseRecipeFilters({ q: long }).terms).toEqual([
      'x'.repeat(MAX_SEARCH_TERM_LENGTH),
    ]);
  });

  it.each(['10', '0', '-30', '30.5', '30min', '', ' 30'])(
    'ignores the time %j, which is not one of the choices',
    time => {
      expect(parseRecipeFilters({ time }).maxMinutes).toBeNull();
    }
  );

  it.each(['vegan', 'veganDiet', 'HalalDiet2', ''])(
    'ignores the unknown diet %j',
    diet => {
      expect(parseRecipeFilters({ diet }).diet).toBeNull();
    }
  );

  it('ignores a blank or too long cuisine', () => {
    expect(parseRecipeFilters({ cuisine: '  ' }).cuisine).toBeNull();
    expect(parseRecipeFilters({ cuisine: 'x'.repeat(101) }).cuisine).toBeNull();
  });

  it('ignores a parameter that is repeated', () => {
    expect(
      parseRecipeFilters({
        q: ['a', 'b'],
        time: ['30', '60'],
        diet: ['VeganDiet', 'HalalDiet'],
        cuisine: ['Italian', 'Greek'],
        favorites: ['1', '1'],
      })
    ).toEqual(NO_FILTERS);
  });
});

describe('hasSearchOrFilters', () => {
  it('is off for no filters and for favorites alone', () => {
    expect(hasSearchOrFilters(NO_FILTERS)).toBe(false);
    expect(hasSearchOrFilters({ ...NO_FILTERS, favoritesOnly: true })).toBe(
      false
    );
  });

  it.each([
    { terms: ['soup'] },
    { maxMinutes: 15 },
    { diet: 'HalalDiet' as const },
    { cuisine: 'Greek' },
  ])('is on for %j', change => {
    expect(hasSearchOrFilters({ ...NO_FILTERS, ...change })).toBe(true);
  });
});

describe('the equipment filter', () => {
  it('keeps a known item and ignores anything else', () => {
    expect(parseRecipeFilters({ equipment: 'oven' }).equipment).toBe('oven');
    expect(parseRecipeFilters({ equipment: 'anvil' }).equipment).toBeNull();
  });
});

describe('libraryHref', () => {
  it('is the plain library without filters or page', () => {
    expect(libraryHref(NO_FILTERS)).toBe('/recipes');
    expect(libraryHref(NO_FILTERS, 1)).toBe('/recipes');
  });

  it('adds only what is on, and the page after the first', () => {
    expect(libraryHref({ ...NO_FILTERS, favoritesOnly: true }, 3)).toBe(
      '/recipes?favorites=1&page=3'
    );
    expect(
      libraryHref(
        {
          terms: ['tomato', 'soup'],
          maxMinutes: 30,
          diet: 'VeganDiet',
          cuisine: 'Italian',
          equipment: 'air-fryer',
          favoritesOnly: true,
        },
        2
      )
    ).toBe(
      '/recipes?q=tomato+soup&time=30&diet=VeganDiet&cuisine=Italian&equipment=air-fryer&favorites=1&page=2'
    );
  });

  it('encodes characters that would break the link', () => {
    expect(
      libraryHref({ ...NO_FILTERS, terms: ['a&b'], cuisine: 'Tex-Mex & more' })
    ).toBe('/recipes?q=a%26b&cuisine=Tex-Mex+%26+more');
  });

  it('survives being read back', () => {
    const filters = {
      ...NO_FILTERS,
      terms: ['пилешки', 'гърди'],
      cuisine: 'Българска',
    };
    const query = Object.fromEntries(
      new URL(`http://x${libraryHref(filters)}`).searchParams
    );
    expect(parseRecipeFilters(query)).toEqual(filters);
  });
});
