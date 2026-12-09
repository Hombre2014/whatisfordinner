import { getDb } from '@/lib/db';
import { ingredientNames } from '@/lib/db/schema';
import {
  createIngredientMatcher,
  type IngredientMatcher,
} from './ingredient-matcher';

/** How long a process keeps the dictionary before it loads it again. */
export const DICTIONARY_TTL_MS = 5 * 60 * 1000;

let cached: { matcher: IngredientMatcher; loadedAt: number } | null = null;

/**
 * The matcher over every known ingredient name, cached per process (a
 * correction made elsewhere is seen within `DICTIONARY_TTL_MS`). Returns
 * `null` when the dictionary cannot be loaded: saving a recipe must never
 * fail because of it, the lines are saved unlinked, and the next save of that
 * recipe tries the match again. The backfill refuses to run without it. A
 * failure is not cached, so the next save tries again.
 */
export const getIngredientMatcher =
  async (): Promise<IngredientMatcher | null> => {
    if (cached && Date.now() - cached.loadedAt < DICTIONARY_TTL_MS) {
      return cached.matcher;
    }
    try {
      const rows = await getDb()
        .select({
          ingredientId: ingredientNames.ingredientId,
          locale: ingredientNames.locale,
          name: ingredientNames.name,
        })
        .from(ingredientNames);
      const matcher = createIngredientMatcher(rows);
      cached = { matcher, loadedAt: Date.now() };
      return matcher;
    } catch {
      return null;
    }
  };

/** Forgets the cached dictionary. For tests. */
export const resetIngredientMatcherCache = (): void => {
  cached = null;
};
