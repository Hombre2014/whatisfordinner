import { describe, expect, it } from 'vitest';
import {
  createIngredientMatcher,
  normalizeIngredientName,
  type IngredientNameEntry,
} from './ingredient-matcher';

const entries: IngredientNameEntry[] = [
  { ingredientId: 'oil', locale: 'en', name: 'olive oil' },
  { ingredientId: 'oil', locale: 'bg', name: 'зехтин' },
  { ingredientId: 'egg', locale: 'en', name: 'egg' },
  { ingredientId: 'egg', locale: 'en', name: 'eggs' },
  { ingredientId: 'egg', locale: 'bg', name: 'яйце' },
  { ingredientId: 'egg', locale: 'bg', name: 'яйца' },
  { ingredientId: 'tomato', locale: 'en', name: 'tomato' },
  { ingredientId: 'berry', locale: 'en', name: 'strawberry' },
  { ingredientId: 'potato', locale: 'en', name: 'potato' },
  { ingredientId: 'leaf', locale: 'en', name: 'bay leaf' },
  { ingredientId: 'pepper', locale: 'en', name: 'black pepper' },
  { ingredientId: 'pepper', locale: 'en', name: 'pepper' },
  { ingredientId: 'ground-beef', locale: 'en', name: 'ground beef' },
  { ingredientId: 'beef', locale: 'en', name: 'beef' },
  { ingredientId: 'dup', locale: 'en', name: 'salt' },
  { ingredientId: 'other', locale: 'en', name: 'Salt!' },
  { ingredientId: 'cheese', locale: 'en', name: 'cheese' },
  { ingredientId: 'sauce', locale: 'en', name: 'sauce' },
  { ingredientId: 'peach', locale: 'en', name: 'peach' },
  { ingredientId: 'dish', locale: 'en', name: 'radish' },
  { ingredientId: 'knife', locale: 'en', name: 'knife' },
];
const { match } = createIngredientMatcher(entries);

describe('normalizeIngredientName', () => {
  it('lower-cases and keeps letters and digits only', () => {
    expect(normalizeIngredientName('  Extra-Virgin  Olive Oil! ')).toBe(
      'extra virgin olive oil'
    );
    expect(normalizeIngredientName('ЗЕХТИН')).toBe('зехтин');
    expect(normalizeIngredientName('')).toBe('');
  });
});

describe('createIngredientMatcher', () => {
  it.each([
    ['olive oil', 'en', 'oil'],
    ['Olive Oil', 'en', 'oil'],
    ['зехтин', 'bg', 'oil'],
    ['eggs', 'en', 'egg'],
    ['яйца', 'bg', 'egg'],
  ])('matches %j (%s) exactly', (name, locale, id) => {
    expect(match(name, locale as 'en' | 'bg')).toBe(id);
  });

  it('tries the other language when the recipe language has no match', () => {
    expect(match('зехтин', 'en')).toBe('oil');
    expect(match('olive oil', 'bg')).toBe('oil');
  });

  it('takes the descriptors off', () => {
    expect(match('fresh chopped tomato', 'en')).toBe('tomato');
    expect(match('large eggs', 'en')).toBe('egg');
    expect(match('пресни яйца', 'bg')).toBe('egg');
  });

  it('keeps words that tell the ingredient apart', () => {
    expect(match('ground beef', 'en')).toBe('ground-beef');
    expect(match('black pepper', 'en')).toBe('pepper');
  });

  it('uses the end of the phrase, longest first', () => {
    expect(match('extra virgin olive oil', 'en')).toBe('oil');
    expect(match('freshly ground black pepper', 'en')).toBe('pepper');
  });

  it('never matches from the start of the phrase', () => {
    expect(match('beef stock', 'en')).toBeNull();
    expect(match('cheese sauce', 'en')).toBe('sauce');
  });

  it('makes a plural singular', () => {
    expect(match('tomatoes', 'en')).toBe('tomato');
    expect(match('potatoes', 'en')).toBe('potato');
    expect(match('strawberries', 'en')).toBe('berry');
    expect(match('bay leaves', 'en')).toBe('leaf');
    expect(match('peaches', 'en')).toBe('peach');
    expect(match('radishes', 'en')).toBe('dish');
    expect(match('knives', 'en')).toBe('knife');
  });

  it('gives the first entry when two spellings normalize alike', () => {
    expect(match('salt', 'en')).toBe('dup');
  });

  it.each([[''], ['   '], ['!!!'], ['unobtainium'], ['fresh'], ['large']])(
    'gives null for %j',
    name => {
      expect(match(name, 'en')).toBeNull();
    }
  );

  it('works with no entries', () => {
    expect(createIngredientMatcher([]).match('salt', 'en')).toBeNull();
  });
});

describe('createIngredientMatcher: known compound names', () => {
  const matcher = createIngredientMatcher([
    { ingredientId: 'ground-beef', locale: 'en', name: 'minced beef' },
    { ingredientId: 'ground-beef', locale: 'en', name: 'ground beef' },
    { ingredientId: 'beef', locale: 'en', name: 'beef' },
  ]);

  it.each([
    ['fresh minced beef', 'ground-beef'],
    ['minced beef', 'ground-beef'],
    ['ground lean beef', 'ground-beef'],
    ['fresh beef', 'beef'],
  ])('matches %j to %s', (name, id) => {
    expect(matcher.match(name, 'en')).toBe(id);
  });
});
