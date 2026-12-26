import { getDb } from '@/lib/db';
import { ingredients } from '@/lib/db/schema';
import type { IngredientLocale } from '@/lib/ingredients/ingredient-matcher';
import { SEED_INGREDIENTS } from '@/lib/ingredients/seed-data';
import {
  INGREDIENT_CATEGORIES,
  type IngredientCategory,
} from '@/lib/ingredients/seed-meta';

/** An ingredient the user can pick, labeled in the user's language. */
export interface PickerIngredient {
  id: string;
  label: string;
}

/** The ingredients of one category, sorted by label. */
export interface PickerGroup {
  category: IngredientCategory;
  items: PickerIngredient[];
}

export interface DictionaryRow {
  id: string;
  key: string;
  category: string;
}

/** The first spelling in the starter list, capitalized, as the label. */
const labelsByKey = (locale: IngredientLocale): Map<string, string> =>
  new Map(
    SEED_INGREDIENTS.flatMap(entry => {
      const first = entry[locale][0];
      if (first === undefined) return [];
      const label = first.charAt(0).toLocaleUpperCase(locale) + first.slice(1);
      return [[entry.key, label] as const];
    })
  );

/**
 * Groups dictionary rows by category, in the order of the categories, each
 * group sorted by label. A row without a label, or with a category we do not
 * know, is left out rather than shown under a wrong heading.
 */
export const groupIngredients = (
  rows: readonly DictionaryRow[],
  locale: IngredientLocale
): PickerGroup[] => {
  const labels = labelsByKey(locale);
  const groups = new Map<IngredientCategory, PickerIngredient[]>();
  for (const row of rows) {
    const label = labels.get(row.key);
    const category = INGREDIENT_CATEGORIES.find(item => item === row.category);
    if (label === undefined || category === undefined) continue;
    groups.set(category, [
      ...(groups.get(category) ?? []),
      { id: row.id, label },
    ]);
  }
  return INGREDIENT_CATEGORIES.flatMap(category => {
    const items = groups.get(category);
    if (items === undefined) return [];
    const sorted = [...items].sort((a, b) =>
      a.label.localeCompare(b.label, locale)
    );
    return [{ category, items: sorted }];
  });
};

/** The dictionary, grouped for the picker in the user's language. */
export const loadIngredientPicker = async (
  locale: IngredientLocale
): Promise<PickerGroup[]> => {
  const rows = await getDb()
    .select({
      id: ingredients.id,
      key: ingredients.key,
      category: ingredients.category,
    })
    .from(ingredients);
  return groupIngredients(rows, locale);
};
