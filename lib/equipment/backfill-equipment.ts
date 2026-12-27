import { and, eq, sql } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { recipes } from '@/lib/db/schema';
import { readRecipeDetails } from '@/lib/recipes/recipe-json-ld';
import { detectEquipment } from './detect';

export interface EquipmentBackfillReport {
  /** Recipes with no equipment yet. */
  checked: number;
  /** Recipes written (on a dry run: that would be written). */
  updated: number;
}

/**
 * Fills the equipment of recipes saved before 0.0.16 from their steps. Only
 * recipes with none are read, so a choice made in the form is kept. A recipe
 * whose equipment the user cleared is read again on a second run, so this is
 * meant to run once. With `dryRun` nothing is written.
 *
 * Users can save while this runs, so a recipe saved since it was read is left
 * alone: that save wins.
 */
export const backfillEquipment = async ({
  dryRun = false,
}: { dryRun?: boolean } = {}): Promise<EquipmentBackfillReport> => {
  const db = getDb();
  const hasNone = sql`cardinality(${recipes.equipment}) = 0`;
  const savedAt = sql<string>`${recipes.updatedAt}::text`;
  const rows = await db
    // As text: a `Date` would lose the microseconds and never match again.
    .select({ id: recipes.id, data: recipes.data, savedAt })
    .from(recipes)
    .where(hasNone);

  let updated = 0;
  for (const row of rows) {
    const equipment = detectEquipment(readRecipeDetails(row.data).steps);
    if (equipment.length === 0) continue;
    if (dryRun) {
      updated++;
      continue;
    }
    const written = await db
      .update(recipes)
      // Both are written together, as a save does. `updatedAt` stays: the
      // user did not edit the recipe.
      .set({ equipment, data: { ...row.data, tool: equipment } })
      // One statement, so no save can slip in between the check and the write.
      .where(
        and(
          eq(recipes.id, row.id),
          hasNone,
          eq(recipes.data, row.data),
          eq(savedAt, row.savedAt)
        )
      )
      .returning({ id: recipes.id });
    updated += written.length;
  }
  return { checked: rows.length, updated };
};
