import { describe, expect, it } from 'vitest';
import { makeRecipeInput } from '@/__tests__/recipe-fixtures';
import {
  DIETS,
  EMPTY_RECIPE_FORM_VALUES,
  MAX_DESCRIPTION_LENGTH,
  MAX_INGREDIENTS,
  MAX_KEYWORDS,
  MAX_KEYWORD_LENGTH,
  MAX_LABEL_LENGTH,
  MAX_NAME_LENGTH,
  MAX_NUTRITION_VALUE,
  MAX_URL_LENGTH,
  isHttpUrl,
  readRecipeForm,
  splitKeywords,
  validateRecipeForm,
  type RecipeFormValues,
} from './recipe-input';

const valid: RecipeFormValues = {
  ...EMPTY_RECIPE_FORM_VALUES,
  name: '  Tomato soup ',
  language: 'en',
  ingredients: ['4 tomatoes', ' 1 onion '],
  steps: ['Chop everything.', 'Simmer for 20 minutes.'],
  prepMinutes: '10',
  cookMinutes: '20',
  servings: '4',
};

describe('readRecipeForm', () => {
  it('reads the submitted fields as text', () => {
    const data = new FormData();
    data.set('name', 'Soup');
    data.set('language', 'bg');
    data.append('ingredients', '4 tomatoes');
    data.append('ingredients', '1 onion');
    data.append('steps', 'Cook.');
    data.set('prepMinutes', '5');
    data.set('cookMinutes', '15');
    data.set('servings', '2');

    expect(readRecipeForm(data)).toEqual({
      ...EMPTY_RECIPE_FORM_VALUES,
      name: 'Soup',
      language: 'bg',
      ingredients: ['4 tomatoes', '1 onion'],
      steps: ['Cook.'],
      prepMinutes: '5',
      cookMinutes: '15',
      servings: '2',
    });
  });

  it('reads the optional fields', () => {
    const data = new FormData();
    data.set('description', 'A soup.');
    data.set('category', 'Dinner');
    data.set('cuisine', 'Bulgarian');
    data.set('keywords', 'soup, easy');
    data.append('diets', 'VeganDiet');
    data.append('diets', 'HalalDiet');
    data.set('calories', '250');
    data.set('saturatedFat', '1.5');
    data.set('sourceUrl', 'https://example.com');

    expect(readRecipeForm(data)).toMatchObject({
      description: 'A soup.',
      category: 'Dinner',
      cuisine: 'Bulgarian',
      keywords: 'soup, easy',
      diets: ['VeganDiet', 'HalalDiet'],
      calories: '250',
      saturatedFat: '1.5',
      sourceUrl: 'https://example.com',
    });
  });

  it('drops blank rows and ignores values that are not text', () => {
    const data = new FormData();
    data.append('ingredients', '4 tomatoes');
    data.append('ingredients', '   ');
    data.append('ingredients', '');
    data.append('steps', new File(['x'], 'steps.txt'));
    data.set('name', new File(['x'], 'name.txt'));

    expect(readRecipeForm(data)).toMatchObject({
      name: '',
      ingredients: ['4 tomatoes'],
      steps: [],
    });
  });

  it('gives empty text for fields that were not submitted', () => {
    expect(readRecipeForm(new FormData())).toEqual(EMPTY_RECIPE_FORM_VALUES);
  });
});

describe('splitKeywords', () => {
  it('splits on commas and trims', () => {
    expect(splitKeywords(' soup ,easy,  quick meal ')).toEqual([
      'soup',
      'easy',
      'quick meal',
    ]);
  });

  it('drops blanks and repeats in any case, keeping the first', () => {
    expect(splitKeywords('Soup,, soup , SOUP,easy,')).toEqual(['Soup', 'easy']);
  });

  it('gives no keywords for empty text', () => {
    expect(splitKeywords('')).toEqual([]);
    expect(splitKeywords(' , ')).toEqual([]);
  });
});

describe('isHttpUrl', () => {
  it.each(['http://example.com', 'https://example.com/a?b=1#c'])(
    'accepts %s',
    value => {
      expect(isHttpUrl(value)).toBe(true);
    }
  );

  it.each([
    'javascript:alert(1)',
    'data:text/html,hi',
    'ftp://example.com',
    'example.com',
    '//example.com',
    // A web scheme with an address that does not parse: `new URL` throws.
    'https://%',
    'http://',
    '',
  ])('rejects %j', value => {
    expect(isHttpUrl(value)).toBe(false);
  });
});

describe('validateRecipeForm', () => {
  it('accepts a complete recipe and trims the text', () => {
    expect(validateRecipeForm(valid)).toEqual({
      ok: true,
      data: makeRecipeInput(),
    });
  });

  it('treats empty times and servings as not given', () => {
    const result = validateRecipeForm({
      ...valid,
      prepMinutes: '',
      cookMinutes: ' ',
      servings: '',
    });

    expect(result).toMatchObject({
      ok: true,
      data: { prepMinutes: null, cookMinutes: null, servings: null },
    });
  });

  it('allows zero minutes', () => {
    expect(validateRecipeForm({ ...valid, prepMinutes: '0' }).ok).toBe(true);
  });

  it('accepts the optional facts and cleans them up', () => {
    const result = validateRecipeForm({
      ...valid,
      description: '  A soup. ',
      category: ' Dinner ',
      cuisine: 'Bulgarian',
      keywords: 'soup, Easy, easy',
      diets: ['VeganDiet', 'VeganDiet', 'KosherDiet'],
      calories: '250',
      protein: '12.5',
      saturatedFat: '0',
      sourceUrl: ' https://example.com/soup ',
    });

    expect(result).toEqual({
      ok: true,
      data: makeRecipeInput({
        description: 'A soup.',
        category: 'Dinner',
        cuisine: 'Bulgarian',
        keywords: ['soup', 'Easy'],
        diets: ['VeganDiet', 'KosherDiet'],
        calories: 250,
        protein: 12.5,
        saturatedFat: 0,
        sourceUrl: 'https://example.com/soup',
      }),
    });
  });

  it('accepts every diet the form offers', () => {
    expect(validateRecipeForm({ ...valid, diets: [...DIETS] }).ok).toBe(true);
  });

  it.each<[string, Partial<RecipeFormValues>, string]>([
    ['name', { name: '   ' }, 'required'],
    ['name', { name: 'x'.repeat(MAX_NAME_LENGTH + 1) }, 'tooLong'],
    ['ingredients', { ingredients: [] }, 'required'],
    [
      'ingredients',
      {
        ingredients: Array.from({ length: MAX_INGREDIENTS + 1 }, () => 'salt'),
      },
      'tooLong',
    ],
    ['ingredients', { ingredients: ['x'.repeat(301)] }, 'tooLong'],
    ['steps', { steps: [] }, 'required'],
    ['language', { language: 'fr' }, 'invalid'],
    ['language', { language: '' }, 'invalid'],
    ['prepMinutes', { prepMinutes: 'soon' }, 'invalid'],
    ['prepMinutes', { prepMinutes: '-5' }, 'invalid'],
    ['cookMinutes', { cookMinutes: '1.5' }, 'invalid'],
    ['cookMinutes', { cookMinutes: '999999' }, 'invalid'],
    ['servings', { servings: '0' }, 'invalid'],
    ['servings', { servings: '5000' }, 'invalid'],
    [
      'description',
      { description: 'x'.repeat(MAX_DESCRIPTION_LENGTH + 1) },
      'tooLong',
    ],
    ['category', { category: 'x'.repeat(MAX_LABEL_LENGTH + 1) }, 'tooLong'],
    ['cuisine', { cuisine: 'x'.repeat(MAX_LABEL_LENGTH + 1) }, 'tooLong'],
    [
      'keywords',
      {
        keywords: Array.from(
          { length: MAX_KEYWORDS + 1 },
          (_, i) => `k${i}`
        ).join(','),
      },
      'tooLong',
    ],
    ['keywords', { keywords: 'x'.repeat(MAX_KEYWORD_LENGTH + 1) }, 'tooLong'],
    ['diets', { diets: ['VeganDiet', 'PizzaDiet'] }, 'invalid'],
    ['calories', { calories: 'lots' }, 'invalid'],
    ['protein', { protein: '-1' }, 'invalid'],
    ['fat', { fat: String(MAX_NUTRITION_VALUE + 1) }, 'invalid'],
    ['sodium', { sodium: '1e999' }, 'invalid'],
    ['sourceUrl', { sourceUrl: 'javascript:alert(1)' }, 'invalid'],
    ['sourceUrl', { sourceUrl: 'ftp://example.com/soup' }, 'invalid'],
    ['sourceUrl', { sourceUrl: 'my grandmother' }, 'invalid'],
    [
      'sourceUrl',
      { sourceUrl: `https://example.com/${'x'.repeat(MAX_URL_LENGTH)}` },
      'tooLong',
    ],
  ])('rejects a bad %s (%j) as %s', (field, change, error) => {
    const result = validateRecipeForm({ ...valid, ...change });

    expect(result).toEqual({
      ok: false,
      errors: expect.objectContaining({ [field]: error }),
    });
  });

  it('reports every bad field, one error each', () => {
    const result = validateRecipeForm({
      ...valid,
      name: '',
      ingredients: [],
      servings: 'many',
    });

    expect(result).toEqual({
      ok: false,
      errors: {
        name: 'required',
        ingredients: 'required',
        servings: 'invalid',
      },
    });
  });
});
