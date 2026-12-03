import { parseFavoritesFilter, parsePage } from '@/lib/recipes/recipe-page';
import { listRecipes } from '@/lib/recipes/recipe-store';
import { requireCurrentUser } from '@/lib/users/require-user';
import { RecipeList } from './RecipeList';

/**
 * Loads one page of the signed-in user's recipes (all of them, or only the
 * favorites). It reads the request, so the page wraps it in `<Suspense>`.
 * Async Server Components cannot be unit tested; the logic is in
 * `parsePage`, `parseFavoritesFilter`, `listRecipes` and `RecipeList`, which
 * are.
 */
export const RecipeListContent = async ({
  searchParams,
  favoriteAction,
}: {
  searchParams: Promise<{
    page?: string | string[];
    favorites?: string | string[];
  }>;
  favoriteAction: (formData: FormData) => void | Promise<void>;
}) => {
  const [user, query] = await Promise.all([requireCurrentUser(), searchParams]);
  const page = parsePage(query.page);
  const favoritesOnly = parseFavoritesFilter(query.favorites);
  const { recipes, hasNextPage } = await listRecipes(
    user.id,
    page,
    favoritesOnly
  );

  return (
    <RecipeList
      recipes={recipes}
      page={page}
      hasNextPage={hasNextPage}
      favoritesOnly={favoritesOnly}
      favoriteAction={favoriteAction}
    />
  );
};
