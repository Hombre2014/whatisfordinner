import { describe, expect, it } from 'vitest';
import {
  MAX_INGREDIENTS,
  MAX_NAME_LENGTH,
  readRecipeForm,
  validateRecipeForm,
  type RecipeFormValues,
} from './recipe-input';

const valid: RecipeFormValues = {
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
      name: 'Soup',
      language: 'bg',
      ingredients: ['4 tomatoes', '1 onion'],
      steps: ['Cook.'],
      prepMinutes: '5',
      cookMinutes: '15',
      servings: '2',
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
    expect(readRecipeForm(new FormData())).toEqual({
      name: '',
      language: '',
      ingredients: [],
      steps: [],
      prepMinutes: '',
      cookMinutes: '',
      servings: '',
    });
  });
});

describe('validateRecipeForm', () => {
  it('accepts a complete recipe and trims the text', () => {
    expect(validateRecipeForm(valid)).toEqual({
      ok: true,
      data: {
        name: 'Tomato soup',
        language: 'en',
        ingredients: ['4 tomatoes', '1 onion'],
        steps: ['Chop everything.', 'Simmer for 20 minutes.'],
        prepMinutes: 10,
        cookMinutes: 20,
        servings: 4,
      },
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
