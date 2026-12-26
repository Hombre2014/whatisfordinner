import { and, asc, desc, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '@/lib/db';
import { ingredientNames, recipeIngredients, recipes } from '@/lib/db/schema';
import { normalizeIngredientName } from '@/lib/ingredients/ingredient-matcher';

/** A recipe line the dictionary could not link, as the correction screen shows it. */
export interface UnlinkedLine {
  recipeId: string;
  recipeName: string;
  position: number;
  /** The line as the author wrote it. */
  originalText: string;
  /** The name read from the line, which the dictionary did not know. */
  name: string;
  language: 'en' | 'bg';
}

/** How many lines the correction screen shows at once. */
export const CORRECTION_PAGE_SIZE = 50;

const uuidSchema = z.uuid();

/** The user's recipe lines that are not linked to an ingredient yet. */
export const listUnlinkedLines = (
  userId: string,
  limit: number = CORRECTION_PAGE_SIZE
): Promise<UnlinkedLine[]> =>
  getDb()
    .select({
      recipeId: recipeIngredients.recipeId,
      recipeName: recipes.name,
      position: recipeIngredients.position,
      originalText: recipeIngredients.originalText,
      name: recipeIngredients.name,
      language: recipes.language,
    })
    .from(recipeIngredients)
    .innerJoin(recipes, eq(recipes.id, recipeIngredients.recipeId))
    .where(
      and(
        eq(recipes.userId, userId),
        isNull(recipeIngredients.ingredientId),
        isNotNull(recipeIngredients.name)
      )
    )
    .orderBy(desc(recipes.updatedAt), asc(recipeIngredients.position))
    .limit(limit)
    .then(rows => rows.map(row => ({ ...row, name: row.name ?? '' })));

/** How many of the user's lines are still unlinked. */
export const countUnlinkedLines = async (userId: string): Promise<number> => {
  const [row] = await getDb()
    .select({ count: sql<number>`count(*)::int` })
    .from(recipeIngredients)
    .innerJoin(recipes, eq(recipes.id, recipeIngredients.recipeId))
    .where(
      and(
        eq(recipes.userId, userId),
        isNull(recipeIngredients.ingredientId),
        isNotNull(recipeIngredients.name)
      )
    );
  return row?.count ?? 0;
};

/**
 * Links one of the user's recipe lines to an ingredient. With `teach` on, the
 * name read from the line is also added as a `user` spelling, so the same
 * name links on the next save (and for every user, as the dictionary is
 * shared). A spelling that another ingredient already has is not changed.
 * Returns `false` when the user has no such line.
 */
export const correctLine = async (
  userId: string,
  recipeId: string,
  position: number,
  ingredientId: string,
  teach: boolean
): Promise<boolean> => {
  if (!uuidSchema.safeParse(recipeId).success) return false;
  if (!uuidSchema.safeParse(ingredientId).success) return false;

  const db = getDb();
  const [recipe] = await db
    .select({ language: recipes.language })
    .from(recipes)
    .where(and(eq(recipes.id, recipeId), eq(recipes.userId, userId)))
    .limit(1);
  if (!recipe) return false;

  const [line] = await db
    .select({ name: recipeIngredients.name })
    .from(recipeIngredients)
    .where(
      and(
        eq(recipeIngredients.recipeId, recipeId),
        eq(recipeIngredients.position, position)
      )
    )
    .limit(1);
  if (!line) return false;

  await db
    .update(recipeIngredients)
    .set({ ingredientId })
    .where(
      and(
        eq(recipeIngredients.recipeId, recipeId),
        eq(recipeIngredients.position, position)
      )
    );

  const name = normalizeIngredientName(line.name ?? '');
  if (teach && name !== '') {
    await db
      .insert(ingredientNames)
      .values({ ingredientId, locale: recipe.language, name, source: 'user' })
      .onConflictDoNothing({
        target: [ingredientNames.locale, ingredientNames.name],
      });
  }
  return true;
};
