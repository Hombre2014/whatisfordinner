import { describe, expect, it } from 'vitest';
import { makeRecipeInput } from '@/__tests__/recipe-fixtures';
import type { RecipeRow } from '@/lib/db/schema';
import { recipeToFormValues } from './recipe-form-values';
import { buildRecipeJsonLd } from './recipe-json-ld';
import { validateRecipeForm } from './recipe-input';

const makeRow = (
  data: unknown,
  changes: Partial<RecipeRow> = {}
): RecipeRow => ({
  id: 'a1',
  userId: 'user-1',
  data: data as RecipeRow['data'],
  name: 'Tomato soup',
  language: 'en',
  prepMinutes: 10,
  cookMinutes: 20,
  totalMinutes: 30,
  isFavorite: false,
  imagePublicId: null,
  sourceUrl: null,
  cuisine: null,
  diets: [],
  equipment: [],
  createdAt: new Date(0),
  updatedAt: new Date(0),
  ...changes,
});

describe('recipeToFormValues', () => {
  it('turns a stored recipe into the text the form works with', () => {
    const input = makeRecipeInput({
      description: 'A soup.',
      category: 'Dinner',
      cuisine: 'Bulgarian',
      keywords: ['soup', 'easy'],
      diets: ['VeganDiet'],
      equipment: ['oven'],
      calories: 250,
      protein: 12.5,
      sourceUrl: 'https://example.com/soup',
    });

    expect(
      recipeToFormValues(makeRow(buildRecipeJsonLd(input)), input.ingredients)
    ).toEqual({
      name: 'Tomato soup',
      language: 'en',
      description: 'A soup.',
      category: 'Dinner',
      cuisine: 'Bulgarian',
      keywords: 'soup, easy',
      diets: ['VeganDiet'],
      equipment: ['oven'],
      ingredients: ['4 tomatoes', '1 onion'],
      steps: ['Chop everything.', 'Simmer for 20 minutes.'],
      prepMinutes: '10',
      cookMinutes: '20',
      servings: '4',
      calories: '250',
      protein: '12.5',
      carbohydrates: '',
      fat: '',
      saturatedFat: '',
      fiber: '',
      sugar: '',
      sodium: '',
      sourceUrl: 'https://example.com/soup',
    });
  });

  it('gives empty text for what the recipe does not have', () => {
    const values = recipeToFormValues(
      makeRow(null, { prepMinutes: null, cookMinutes: null }),
      ['salt']
    );

    expect(values).toMatchObject({
      name: 'Tomato soup',
      description: '',
      keywords: '',
      diets: [],
      ingredients: ['salt'],
      steps: [],
      prepMinutes: '',
      cookMinutes: '',
      servings: '',
      calories: '',
      sourceUrl: '',
    });
  });

  it('keeps the number of a yield written as text', () => {
    expect(
      recipeToFormValues(makeRow({ recipeYield: '6 servings' }), ['x']).servings
    ).toBe('6');
    expect(
      recipeToFormValues(makeRow({ recipeYield: 'a crowd' }), ['x']).servings
    ).toBe('');
  });

  it('gives values that pass the form validation unchanged', () => {
    const input = makeRecipeInput({
      description: 'A soup.',
      keywords: ['soup'],
      diets: ['HalalDiet', 'VeganDiet'],
      fat: 3.5,
      sourceUrl: 'https://example.com',
    });
    const values = recipeToFormValues(
      makeRow(buildRecipeJsonLd(input)),
      input.ingredients
    );

    // Saving an edit form nobody touched must not change the recipe.
    expect(validateRecipeForm(values)).toEqual({
      ok: true,
      data: {
        ...input,
        // The diets come back in the order the form shows them.
        diets: ['VeganDiet', 'HalalDiet'],
      },
    });
  });
});
