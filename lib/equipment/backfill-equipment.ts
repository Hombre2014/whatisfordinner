import { eq, sql } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { recipes } from '@/lib/db/schema';
import { readRecipeDetails } from '@/lib/recipes/recipe-json-ld';
import { detectEquipment } from './detect';

export interface EquipmentBackfillReport {
  /** Recipes with no equipment yet. */
  checked: number;
  /** Recipes in whose steps equipment was found. */
  updated: number;
}

/**
 * Fills the equipment of recipes saved before 0.0.16 from their steps. Only
 * recipes with none are read, so a choice made in the form is kept. A recipe
 * whose equipment the user cleared is read again on a second run, so this is
 * meant to run once. With `dryRun` nothing is written.
 */
export const backfillEquipment = async ({
  dryRun = false,
}: { dryRun?: boolean } = {}): Promise<EquipmentBackfillReport> => {
  const db = getDb();
  const rows = await db
    .select({ id: recipes.id, data: recipes.data })
    .from(recipes)
    .where(sql`cardinality(${recipes.equipment}) = 0`);

  let updated = 0;
  for (const row of rows) {
    const equipment = detectEquipment(readRecipeDetails(row.data).steps);
    if (equipment.length === 0) continue;
    updated++;
    if (dryRun) continue;
    await db
      .update(recipes)
      // Both are written together, as a save does. `updatedAt` stays: the
      // user did not edit the recipe.
      .set({ equipment, data: { ...row.data, tool: equipment } })
      .where(eq(recipes.id, row.id));
  }
  return { checked: rows.length, updated };
};
