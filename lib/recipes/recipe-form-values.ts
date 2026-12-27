import type { RecipeRow } from '@/lib/db/schema';
import type { RecipeFormValues } from './recipe-input';
import { readRecipeDetails } from './recipe-json-ld';

const asText = (value: number | null) => (value === null ? '' : String(value));

/**
 * The edit form's starting values: the stored recipe as the text the form
 * works with. The first whole number in a yield like "4 servings" is kept;
 * the form only has a field for the number.
 */
export const recipeToFormValues = (
  recipe: RecipeRow,
  ingredients: string[]
): RecipeFormValues => {
  const details = readRecipeDetails(recipe.data);
  const { nutrition } = details;

  return {
    name: recipe.name,
    language: recipe.language,
    description: details.description ?? '',
    category: details.category ?? '',
    cuisine: details.cuisine ?? '',
    keywords: details.keywords.join(', '),
    diets: details.diets,
    equipment: details.equipment,
    ingredients,
    steps: details.steps,
    prepMinutes: asText(recipe.prepMinutes),
    cookMinutes: asText(recipe.cookMinutes),
    servings: /\d+/.exec(details.servings ?? '')?.[0] ?? '',
    calories: asText(nutrition.calories),
    protein: asText(nutrition.protein),
    carbohydrates: asText(nutrition.carbohydrates),
    fat: asText(nutrition.fat),
    saturatedFat: asText(nutrition.saturatedFat),
    fiber: asText(nutrition.fiber),
    sugar: asText(nutrition.sugar),
    sodium: asText(nutrition.sodium),
    sourceUrl: details.sourceUrl ?? '',
  };
};
