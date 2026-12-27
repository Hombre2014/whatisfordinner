import type { RecipeInput } from '@/lib/recipes/recipe-input';

/**
 * A valid recipe with only the required parts and nothing optional filled in.
 * Tests override what they care about, so a new optional field only needs to
 * be added here.
 */
export const makeRecipeInput = (
  overrides: Partial<RecipeInput> = {}
): RecipeInput => ({
  name: 'Tomato soup',
  language: 'en',
  description: '',
  category: '',
  cuisine: '',
  keywords: [],
  diets: [],
  equipment: [],
  ingredients: ['4 tomatoes', '1 onion'],
  steps: ['Chop everything.', 'Simmer for 20 minutes.'],
  prepMinutes: 10,
  cookMinutes: 20,
  servings: 4,
  calories: null,
  protein: null,
  carbohydrates: null,
  fat: null,
  saturatedFat: null,
  fiber: null,
  sugar: null,
  sodium: null,
  sourceUrl: '',
  ...overrides,
});
