import {
  type IngredientLocale,
  type IngredientMatcher,
} from './ingredient-matcher';
import { parseIngredientLine } from './parse-ingredient';

/** The `recipe_ingredients` columns that come from reading a line. */
export interface IngredientColumns {
  quantity: number | null;
  quantityMax: number | null;
  unit: string | null;
  name: string;
  note: string | null;
  optional: boolean;
  ingredientId: string | null;
}

/**
 * Reads one line and looks its name up. Without a matcher (the dictionary
 * could not be loaded) the line is still parsed and just stays unlinked.
 */
export const readIngredientColumns = (
  line: string,
  locale: IngredientLocale,
  matcher: IngredientMatcher | null
): IngredientColumns => {
  const parsed = parseIngredientLine(line);
  return {
    ...parsed,
    ingredientId: matcher?.match(parsed.name, locale) ?? null,
  };
};
