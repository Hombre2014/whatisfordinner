import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '@/lib/db';
import { recipeIngredients, recipes, type RecipeRow } from '@/lib/db/schema';
import type { RecipeInput } from './recipe-input';
import {
  buildRecipeJsonLd,
  getTotalMinutes,
  mergeRecipeJsonLd,
} from './recipe-json-ld';
import { MAX_PAGE } from './recipe-page';

/** How many recipes one page of the library shows. */
export const RECIPE_PAGE_SIZE = 20;

/** A recipe as shown in the list. */
export type RecipeSummary = Pick<
  RecipeRow,
  'id' | 'name' | 'language' | 'totalMinutes' | 'isFavorite' | 'createdAt'
>;

/** A recipe with its ingredient lines, as shown on the detail page. */
export interface RecipeWithIngredients {
  recipe: RecipeRow;
  ingredients: string[];
}

/**
 * Stores a recipe and its ingredient lines in one transaction, so the table
 * and the JSON-LD copy cannot drift apart. Returns the new recipe id.
 */
export const createRecipe = async (
  userId: string,
  input: RecipeInput
): Promise<string> =>
  getDb().transaction(async tx => {
    const [created] = await tx
      .insert(recipes)
      .values({
        userId,
        data: buildRecipeJsonLd(input),
        name: input.name,
        language: input.language,
        prepMinutes: input.prepMinutes,
        cookMinutes: input.cookMinutes,
        totalMinutes: getTotalMinutes(input.prepMinutes, input.cookMinutes),
      })
      .returning({ id: recipes.id });

    await tx.insert(recipeIngredients).values(
      input.ingredients.map((originalText, position) => ({
        recipeId: created.id,
        position,
        originalText,
      }))
    );
    return created.id;
  });

const uuidSchema = z.uuid();

/** Matches one recipe of one user, so every write checks the owner. */
const ownRecipe = (userId: string, recipeId: string) =>
  and(eq(recipes.id, recipeId), eq(recipes.userId, userId));

/**
 * Replaces a recipe's contents (the row, the stored JSON-LD and the ingredient
 * lines) in one transaction. Returns `false` when the user has no such recipe;
 * another user's recipe gives `false` too. The row is locked while it is read,
 * so two saves at the same moment cannot mix their JSON-LD.
 */
export const updateRecipe = async (
  userId: string,
  recipeId: string,
  input: RecipeInput
): Promise<boolean> => {
  if (!uuidSchema.safeParse(recipeId).success) return false;

  return getDb().transaction(async tx => {
    const [existing] = await tx
      .select({ data: recipes.data })
      .from(recipes)
      .where(ownRecipe(userId, recipeId))
      .limit(1)
      .for('update');
    if (!existing) return false;

    await tx
      .update(recipes)
      .set({
        data: mergeRecipeJsonLd(existing.data, buildRecipeJsonLd(input)),
        name: input.name,
        language: input.language,
        prepMinutes: input.prepMinutes,
        cookMinutes: input.cookMinutes,
        totalMinutes: getTotalMinutes(input.prepMinutes, input.cookMinutes),
        updatedAt: new Date(),
      })
      .where(ownRecipe(userId, recipeId));

    await tx
      .delete(recipeIngredients)
      .where(eq(recipeIngredients.recipeId, recipeId));
    await tx.insert(recipeIngredients).values(
      input.ingredients.map((originalText, position) => ({
        recipeId,
        position,
        originalText,
      }))
    );
    return true;
  });
};

/**
 * Deletes one of the user's recipes; its ingredient lines go with it
 * (`ON DELETE CASCADE`). Returns `false` when there was nothing to delete.
 */
export const deleteRecipe = async (
  userId: string,
  recipeId: string
): Promise<boolean> => {
  if (!uuidSchema.safeParse(recipeId).success) return false;

  const deleted = await getDb()
    .delete(recipes)
    .where(ownRecipe(userId, recipeId))
    .returning({ id: recipes.id });
  return deleted.length > 0;
};

/**
 * Marks one of the user's recipes as a favorite, or removes the mark. It does
 * not touch `updated_at`: a favorite is not a change to the recipe. Returns
 * `false` when the user has no such recipe.
 */
export const setRecipeFavorite = async (
  userId: string,
  recipeId: string,
  isFavorite: boolean
): Promise<boolean> => {
  if (!uuidSchema.safeParse(recipeId).success) return false;

  const updated = await getDb()
    .update(recipes)
    .set({ isFavorite })
    .where(ownRecipe(userId, recipeId))
    .returning({ id: recipes.id });
  return updated.length > 0;
};

/** One page of the library. */
export interface RecipePage {
  recipes: RecipeSummary[];
  hasNextPage: boolean;
}

/**
 * One page (1-based) of the user's own recipes, newest first, or only the
 * favorites. It asks for one row more than the page holds: that extra row only
 * tells whether a next page exists, so no count query is needed. The id breaks
 * ties between recipes created at the same moment, so a recipe never moves
 * between pages.
 */
export const listRecipes = async (
  userId: string,
  page = 1,
  favoritesOnly = false
): Promise<RecipePage> => {
  const rows = await getDb()
    .select({
      id: recipes.id,
      name: recipes.name,
      language: recipes.language,
      totalMinutes: recipes.totalMinutes,
      isFavorite: recipes.isFavorite,
      createdAt: recipes.createdAt,
    })
    .from(recipes)
    .where(
      and(
        eq(recipes.userId, userId),
        favoritesOnly ? eq(recipes.isFavorite, true) : undefined
      )
    )
    .orderBy(desc(recipes.createdAt), desc(recipes.id))
    .limit(RECIPE_PAGE_SIZE + 1)
    .offset((page - 1) * RECIPE_PAGE_SIZE);

  return {
    recipes: rows.slice(0, RECIPE_PAGE_SIZE),
    // No next page past the last supported one, which `parsePage` would refuse.
    hasNextPage: rows.length > RECIPE_PAGE_SIZE && page < MAX_PAGE,
  };
};

/**
 * One of the user's own recipes, or `null`. Another user's recipe gives
 * `null` too, so the app never reveals that it exists. An id that is not a
 * UUID is rejected before the query, which would otherwise fail in Postgres.
 */
export const getRecipe = async (
  userId: string,
  recipeId: string
): Promise<RecipeWithIngredients | null> => {
  if (!uuidSchema.safeParse(recipeId).success) return null;

  const db = getDb();
  const [recipe] = await db
    .select()
    .from(recipes)
    .where(and(eq(recipes.id, recipeId), eq(recipes.userId, userId)))
    .limit(1);
  if (!recipe) return null;

  const lines = await db
    .select({ originalText: recipeIngredients.originalText })
    .from(recipeIngredients)
    .where(eq(recipeIngredients.recipeId, recipe.id))
    .orderBy(recipeIngredients.position);

  return { recipe, ingredients: lines.map(line => line.originalText) };
};
