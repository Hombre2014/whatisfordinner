import {
  parseRecipeFilters,
  type LibraryQuery,
} from '@/lib/recipes/recipe-filters';
import { parsePage } from '@/lib/recipes/recipe-page';
import { listCuisines, listRecipes } from '@/lib/recipes/recipe-store';
import { requireCurrentUser } from '@/lib/users/require-user';
import { RecipeList } from './RecipeList';

/**
 * Loads one page of the signed-in user's recipes that match the search and
 * the filters in the URL. It reads the request, so the page wraps it in
 * `<Suspense>`. Async Server Components cannot be unit tested; the logic is in
 * `parsePage`, `parseRecipeFilters`, `listRecipes`, `listCuisines` and
 * `RecipeList`, which are.
 */
export const RecipeListContent = async ({
  searchParams,
  favoriteAction,
}: {
  searchParams: Promise<LibraryQuery>;
  favoriteAction: (formData: FormData) => void | Promise<void>;
}) => {
  const [user, query] = await Promise.all([requireCurrentUser(), searchParams]);
  const page = parsePage(query.page);
  const filters = parseRecipeFilters(query);
  const [{ recipes, hasNextPage }, cuisines] = await Promise.all([
    listRecipes(user.id, page, filters),
    listCuisines(user.id),
  ]);

  return (
    <RecipeList
      recipes={recipes}
      page={page}
      hasNextPage={hasNextPage}
      filters={filters}
      cuisines={cuisines}
      favoriteAction={favoriteAction}
    />
  );
};
