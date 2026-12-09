import { and, asc, eq, gt, isNull, or } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { recipeIngredients, recipes } from '@/lib/db/schema';
import { readIngredientColumns } from './ingredient-columns';
import { getIngredientMatcher } from './ingredient-dictionary';

const BATCH_SIZE = 200;

export interface BackfillReport {
  /** Lines that had not been read yet. */
  read: number;
  /** Of those, how many were linked to an ingredient. */
  linked: number;
  /** Of those, how many have a quantity. */
  withQuantity: number;
  /** Whether nothing was written. */
  dryRun: boolean;
}

/** The lines after the last one read, in primary key order. */
const pastCursor = (after: { recipeId: string; position: number } | null) =>
  after
    ? or(
        gt(recipeIngredients.recipeId, after.recipeId),
        and(
          eq(recipeIngredients.recipeId, after.recipeId),
          gt(recipeIngredients.position, after.position)
        )
      )
    : undefined;

/**
 * Reads the ingredient lines saved before the ingredient model existed
 * (`name IS NULL`) and fills in their columns. Lines already read are not
 * touched, so it is safe to run again; run the seed first, or the lines are
 * read but not linked (they are linked the next time they are saved).
 * With `dryRun` it only counts.
 */
export const backfillIngredients = async (
  options: { dryRun?: boolean } = {}
): Promise<BackfillReport> => {
  const dryRun = options.dryRun ?? false;
  const db = getDb();
  // Without the dictionary a line would be marked read with no link, and the
  // backfill would never look at it again. So stop before any write.
  const matcher = await getIngredientMatcher();
  if (matcher === null) {
    throw new Error(
      'The ingredient dictionary could not be loaded. Nothing was changed; run the backfill again.'
    );
  }
  const report: BackfillReport = {
    read: 0,
    linked: 0,
    withQuantity: 0,
    dryRun,
  };

  // Walk by primary key: in a dry run nothing changes, so "the first rows
  // still unread" would be the same rows every time.
  let after: { recipeId: string; position: number } | null = null;
  for (;;) {
    const rows: {
      recipeId: string;
      position: number;
      originalText: string;
      language: 'en' | 'bg';
    }[] = await db
      .select({
        recipeId: recipeIngredients.recipeId,
        position: recipeIngredients.position,
        originalText: recipeIngredients.originalText,
        language: recipes.language,
      })
      .from(recipeIngredients)
      .innerJoin(recipes, eq(recipes.id, recipeIngredients.recipeId))
      .where(and(isNull(recipeIngredients.name), pastCursor(after)))
      .orderBy(asc(recipeIngredients.recipeId), asc(recipeIngredients.position))
      .limit(BATCH_SIZE);
    if (rows.length === 0) break;

    for (const row of rows) {
      const columns = readIngredientColumns(
        row.originalText,
        row.language,
        matcher
      );
      report.read += 1;
      if (columns.ingredientId !== null) report.linked += 1;
      if (columns.quantity !== null) report.withQuantity += 1;
      if (!dryRun) {
        await db
          .update(recipeIngredients)
          .set(columns)
          .where(
            and(
              eq(recipeIngredients.recipeId, row.recipeId),
              eq(recipeIngredients.position, row.position),
              // If the recipe was saved after the select above, `updateRecipe`
              // replaced this line with one that is already read (it has a
              // name). Writing the old text's result over it would be wrong.
              isNull(recipeIngredients.name)
            )
          );
      }
    }
    const last = rows[rows.length - 1];
    after = { recipeId: last.recipeId, position: last.position };
  }
  return report;
};

/**
 * Whether the command line asks for a dry run. Looks at every argument, so it
 * does not matter whether pnpm passes a leading `--` on to the script.
 */
export const isDryRun = (argv: readonly string[]): boolean =>
  argv.includes('--dry');
