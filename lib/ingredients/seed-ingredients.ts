import { eq, inArray } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { ingredientNames, ingredients } from '@/lib/db/schema';
import { normalizeIngredientName } from './ingredient-matcher';
import { categoryOf, isStapleKey } from './seed-meta';
import { SEED_INGREDIENTS, type SeedIngredient } from './seed-data';

const BATCH_SIZE = 500;

export interface SeedReport {
  /** Ingredients the seed has. */
  ingredients: number;
  /** Ingredients that were new. */
  ingredientsAdded: number;
  /** Names the seed has. */
  names: number;
  /** Names that were new. */
  namesAdded: number;
}

/** The row for a starter ingredient, with its category and staple flag. */
const classified = (item: SeedIngredient) => ({
  key: item.key,
  category: categoryOf(item.key),
  isStaple: isStapleKey(item.key),
});

const chunk = <T>(items: readonly T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size)
  );

/**
 * Writes the starter dictionary. Safe to run again: existing ingredients and
 * names are left as they are (`ON CONFLICT DO NOTHING`), so a correction made
 * by a user, or a name already taken, is never overwritten.
 */
export const seedIngredients = async (
  data: readonly SeedIngredient[] = SEED_INGREDIENTS
): Promise<SeedReport> => {
  const db = getDb();
  let ingredientsAdded = 0;
  for (const part of chunk(data, BATCH_SIZE)) {
    const added = await db
      .insert(ingredients)
      .values(part.map(item => classified(item)))
      .onConflictDoNothing()
      .returning({ id: ingredients.id });
    ingredientsAdded += added.length;
  }

  const idByKey = new Map<string, string>();
  for (const part of chunk(
    data.map(item => item.key),
    BATCH_SIZE
  )) {
    const rows = await db
      .select({ id: ingredients.id, key: ingredients.key })
      .from(ingredients)
      .where(inArray(ingredients.key, part));
    for (const row of rows) idByKey.set(row.key, row.id);
  }

  // Rows that already exist keep their names (a user may have corrected
  // them), but their category and staple flag follow the curated lists.
  for (const part of chunk(data, BATCH_SIZE)) {
    await Promise.all(
      part.map(item =>
        db
          .update(ingredients)
          .set({
            category: categoryOf(item.key),
            isStaple: isStapleKey(item.key),
          })
          .where(eq(ingredients.key, item.key))
      )
    );
  }

  const names = data.flatMap(item =>
    (['en', 'bg'] as const).flatMap(locale =>
      item[locale].map(name => ({
        ingredientId: idByKey.get(item.key) as string,
        locale,
        name: normalizeIngredientName(name),
        source: 'seed' as const,
      }))
    )
  );
  let namesAdded = 0;
  for (const part of chunk(names, BATCH_SIZE)) {
    const added = await db
      .insert(ingredientNames)
      .values(part)
      .onConflictDoNothing({
        target: [ingredientNames.locale, ingredientNames.name],
      })
      .returning({ id: ingredientNames.id });
    namesAdded += added.length;
  }

  return {
    ingredients: data.length,
    ingredientsAdded,
    names: names.length,
    namesAdded,
  };
};
