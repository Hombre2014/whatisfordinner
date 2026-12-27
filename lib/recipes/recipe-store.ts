import {
  and,
  arrayContains,
  desc,
  eq,
  ilike,
  isNotNull,
  lte,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '@/lib/db';
import { recipeIngredients, recipes, type RecipeRow } from '@/lib/db/schema';
import { getIngredientMatcher } from '@/lib/ingredients/ingredient-dictionary';
import { readIngredientColumns } from '@/lib/ingredients/ingredient-columns';
import { NO_FILTERS, type RecipeFilters } from './recipe-filters';
import type { RecipeInput } from './recipe-input';
import {
  buildRecipeJsonLd,
  getTotalMinutes,
  mergeRecipeJsonLd,
} from './recipe-json-ld';
import { MAX_PAGE } from './recipe-page';
import { normalizeSourceUrl } from './normalize-source-url';

/** How many recipes one page of the library shows. */
export const RECIPE_PAGE_SIZE = 20;

/** A recipe as shown in the list. */
export type RecipeSummary = Pick<
  RecipeRow,
  | 'id'
  | 'name'
  | 'language'
  | 'totalMinutes'
  | 'isFavorite'
  | 'imagePublicId'
  | 'createdAt'
>;

/** A photo that was uploaded and is ready to be attached to a recipe. */
export interface StoredImage {
  publicId: string;
  /** The delivery address, kept in the JSON-LD as `image`. */
  url: string;
}

/** What an edit does with the recipe's photo. */
export type ImageChange =
  { kind: 'keep' } | { kind: 'remove' } | ({ kind: 'set' } & StoredImage);

const KEEP_IMAGE: ImageChange = { kind: 'keep' };

/** A recipe with its ingredient lines, as shown on the detail page. */
export interface RecipeWithIngredients {
  recipe: RecipeRow;
  ingredients: string[];
}

/**
 * The copies of the cuisine and the diets that the library filters use, and
 * of the source link that the importer compares. They are written in the same
 * statement as the JSON-LD, so they cannot drift.
 */
const filterColumns = (input: RecipeInput) => ({
  cuisine: input.cuisine === '' ? null : input.cuisine,
  diets: input.diets,
  equipment: input.equipment,
  sourceUrl: normalizeSourceUrl(input.sourceUrl),
});

/**
 * Stores a recipe and its ingredient lines in one transaction, so the table
 * and the JSON-LD copy cannot drift apart. Returns the new recipe id. The
 * photo, when there is one, was uploaded before this call.
 */
export const createRecipe = async (
  userId: string,
  input: RecipeInput,
  image?: StoredImage
): Promise<string> => {
  // Read the lines before the transaction, so the dictionary lookup does not
  // hold a connection open.
  const matcher = await getIngredientMatcher();
  return getDb().transaction(async tx => {
    const [created] = await tx
      .insert(recipes)
      .values({
        userId,
        data: image
          ? { ...buildRecipeJsonLd(input), image: image.url }
          : buildRecipeJsonLd(input),
        name: input.name,
        language: input.language,
        prepMinutes: input.prepMinutes,
        cookMinutes: input.cookMinutes,
        totalMinutes: getTotalMinutes(input.prepMinutes, input.cookMinutes),
        imagePublicId: image?.publicId ?? null,
        ...filterColumns(input),
      })
      .returning({ id: recipes.id });

    await tx.insert(recipeIngredients).values(
      input.ingredients.map((originalText, position) => ({
        recipeId: created.id,
        position,
        originalText,
        ...readIngredientColumns(originalText, input.language, matcher),
      }))
    );
    return created.id;
  });
};

const uuidSchema = z.uuid();

/** Matches one recipe of one user, so every write checks the owner. */
const ownRecipe = (userId: string, recipeId: string) =>
  and(eq(recipes.id, recipeId), eq(recipes.userId, userId));

/**
 * Whether the user owns the recipe. Used to authorize before expensive work
 * (a photo upload); the write still checks the owner itself.
 */
export const ownsRecipe = async (
  userId: string,
  recipeId: string
): Promise<boolean> => {
  if (!uuidSchema.safeParse(recipeId).success) return false;

  const [row] = await getDb()
    .select({ id: recipes.id })
    .from(recipes)
    .where(ownRecipe(userId, recipeId))
    .limit(1);
  return row !== undefined;
};

/**
 * The id of the user's recipe that came from this page, or `null`. The link is
 * compared in its normalized form, so `http://`, a trailing slash, tracking
 * parameters and a `#fragment` do not make a page look new. When the user has
 * several, the oldest is returned. Recipes saved before this column existed
 * have no stored link and are not found.
 */
export const findRecipeBySourceUrl = async (
  userId: string,
  link: string
): Promise<string | null> => {
  const normalized = normalizeSourceUrl(link);
  if (normalized === null) return null;

  const [row] = await getDb()
    .select({ id: recipes.id })
    .from(recipes)
    .where(and(eq(recipes.userId, userId), eq(recipes.sourceUrl, normalized)))
    .orderBy(recipes.createdAt, recipes.id)
    .limit(1);
  return row?.id ?? null;
};

/**
 * Whether one of the user's recipes points at this photo. A save that failed
 * with an error may still have been committed (the connection can drop after
 * the commit, before the answer arrives), so the caller asks this before it
 * deletes a photo it believes is unused.
 */
export const userHasImage = async (
  userId: string,
  publicId: string
): Promise<boolean> => {
  const [row] = await getDb()
    .select({ id: recipes.id })
    .from(recipes)
    .where(and(eq(recipes.userId, userId), eq(recipes.imagePublicId, publicId)))
    .limit(1);
  return row !== undefined;
};

/**
 * Replaces a recipe's contents (the row, the stored JSON-LD and the ingredient
 * lines) in one transaction, and sets, removes or keeps its photo. Returns
 * `null` when the user has no such recipe (another user's recipe gives `null`
 * too). Otherwise it returns the public id of the photo that was replaced or
 * removed (or `null`), so the caller can delete it from Cloudinary once the
 * save is safe. The row is locked while it is read, so two saves at the same
 * moment cannot mix their JSON-LD.
 */
export const updateRecipe = async (
  userId: string,
  recipeId: string,
  input: RecipeInput,
  image: ImageChange = KEEP_IMAGE
): Promise<{ replacedImageId: string | null } | null> => {
  if (!uuidSchema.safeParse(recipeId).success) return null;

  const matcher = await getIngredientMatcher();
  return getDb().transaction(async tx => {
    const [existing] = await tx
      .select({ data: recipes.data, imagePublicId: recipes.imagePublicId })
      .from(recipes)
      .where(ownRecipe(userId, recipeId))
      .limit(1)
      .for('update');
    if (!existing) return null;

    const merged = mergeRecipeJsonLd(existing.data, buildRecipeJsonLd(input));
    await tx
      .update(recipes)
      .set({
        // The builder has no `image`, so the stored one stays unless it is
        // replaced here; `undefined` is left out of the JSON when it is stored.
        data:
          image.kind === 'set'
            ? { ...merged, image: image.url }
            : image.kind === 'remove'
              ? { ...merged, image: undefined }
              : merged,
        ...(image.kind === 'set' && { imagePublicId: image.publicId }),
        ...(image.kind === 'remove' && { imagePublicId: null }),
        name: input.name,
        language: input.language,
        prepMinutes: input.prepMinutes,
        cookMinutes: input.cookMinutes,
        totalMinutes: getTotalMinutes(input.prepMinutes, input.cookMinutes),
        ...filterColumns(input),
        updatedAt: new Date(),
      })
      .where(ownRecipe(userId, recipeId));

    // The lines are written again below. A line whose text did not change keeps
    // its link, which the user may have set on the correction screen without
    // teaching the name to the dictionary. Lines with the same text can have
    // different links, so they are matched one to one, in their order.
    const previousLines = await tx
      .select({
        originalText: recipeIngredients.originalText,
        ingredientId: recipeIngredients.ingredientId,
      })
      .from(recipeIngredients)
      .where(eq(recipeIngredients.recipeId, recipeId))
      .orderBy(recipeIngredients.position);
    const links = new Map<string, (string | null)[]>();
    for (const line of previousLines) {
      const sameText = links.get(line.originalText) ?? [];
      sameText.push(line.ingredientId);
      links.set(line.originalText, sameText);
    }

    await tx
      .delete(recipeIngredients)
      .where(eq(recipeIngredients.recipeId, recipeId));
    await tx.insert(recipeIngredients).values(
      input.ingredients.map((originalText, position) => {
        const columns = readIngredientColumns(
          originalText,
          input.language,
          matcher
        );
        return {
          recipeId,
          position,
          originalText,
          ...columns,
          // Each earlier line is used once; an unlinked one takes the match.
          ingredientId:
            links.get(originalText)?.shift() ?? columns.ingredientId,
        };
      })
    );
    return {
      replacedImageId: image.kind === 'keep' ? null : existing.imagePublicId,
    };
  });
};

/**
 * Deletes one of the user's recipes; its ingredient lines go with it
 * (`ON DELETE CASCADE`). Returns `null` when there was nothing to delete,
 * otherwise the public id of the recipe's photo (or `null`), so the caller can
 * delete it from Cloudinary.
 */
export const deleteRecipe = async (
  userId: string,
  recipeId: string
): Promise<{ imagePublicId: string | null } | null> => {
  if (!uuidSchema.safeParse(recipeId).success) return null;

  const [deleted] = await getDb()
    .delete(recipes)
    .where(ownRecipe(userId, recipeId))
    .returning({ imagePublicId: recipes.imagePublicId });
  return deleted ?? null;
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

/** Escapes `\`, `%` and `_`, so a search word is matched as plain text. */
const escapeLike = (term: string) => term.replace(/[\\%_]/g, '\\$&');

/**
 * The conditions of one library query. Every search word must be found in the
 * name or in at least one ingredient line (`ILIKE` folds the case of Latin and
 * Cyrillic letters alike on this database). Without an index, the scan only
 * covers the user's own rows.
 */
const filterConditions = (filters: RecipeFilters): (SQL | undefined)[] => [
  ...filters.terms.map(term => {
    const pattern = `%${escapeLike(term)}%`;
    return or(
      ilike(recipes.name, pattern),
      sql`exists (select 1 from ${recipeIngredients} where ${recipeIngredients.recipeId} = ${recipes.id} and ${recipeIngredients.originalText} ilike ${pattern})`
    );
  }),
  filters.maxMinutes === null
    ? undefined
    : lte(recipes.totalMinutes, filters.maxMinutes),
  filters.diet ? arrayContains(recipes.diets, [filters.diet]) : undefined,
  filters.equipment
    ? arrayContains(recipes.equipment, [filters.equipment])
    : undefined,
  filters.cuisine
    ? sql`lower(${recipes.cuisine}) = lower(${filters.cuisine})`
    : undefined,
  filters.favoritesOnly ? eq(recipes.isFavorite, true) : undefined,
];

/**
 * One page (1-based) of the user's own recipes that match the search and the
 * filters, newest first. It asks for one row more than the page holds: that
 * extra row only tells whether a next page exists, so no count query is
 * needed. The id breaks ties between recipes created at the same moment, so a
 * recipe never moves between pages.
 */
export const listRecipes = async (
  userId: string,
  page = 1,
  filters: RecipeFilters = NO_FILTERS
): Promise<RecipePage> => {
  const rows = await getDb()
    .select({
      id: recipes.id,
      name: recipes.name,
      language: recipes.language,
      totalMinutes: recipes.totalMinutes,
      isFavorite: recipes.isFavorite,
      imagePublicId: recipes.imagePublicId,
      createdAt: recipes.createdAt,
    })
    .from(recipes)
    .where(and(eq(recipes.userId, userId), ...filterConditions(filters)))
    .orderBy(desc(recipes.createdAt), desc(recipes.id))
    .limit(RECIPE_PAGE_SIZE + 1)
    .offset((page - 1) * RECIPE_PAGE_SIZE);

  return {
    recipes: rows.slice(0, RECIPE_PAGE_SIZE),
    // No next page past the last supported one, which `parsePage` would refuse.
    hasNextPage: rows.length > RECIPE_PAGE_SIZE && page < MAX_PAGE,
  };
};

/** The most cuisines the filter offers. */
const MAX_CUISINE_OPTIONS = 100;

/**
 * The cuisines the user's recipes use, for the cuisine filter. "Italian" and
 * "italian" count once (the spelling of one of them is shown), because the
 * filter ignores case.
 */
export const listCuisines = async (userId: string): Promise<string[]> => {
  const rows = await getDb()
    .select({ cuisine: sql<string>`min(${recipes.cuisine})` })
    .from(recipes)
    .where(and(eq(recipes.userId, userId), isNotNull(recipes.cuisine)))
    .groupBy(sql`lower(${recipes.cuisine})`)
    .orderBy(sql`lower(${recipes.cuisine})`)
    .limit(MAX_CUISINE_OPTIONS);
  return rows.map(row => row.cuisine);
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
