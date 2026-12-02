import { parsePage } from '@/lib/recipes/recipe-page';
import { listRecipes } from '@/lib/recipes/recipe-store';
import { requireCurrentUser } from '@/lib/users/require-user';
import { RecipeList } from './RecipeList';

/**
 * Loads one page of the signed-in user's recipes. It reads the request, so the
 * page wraps it in `<Suspense>`. Async Server Components cannot be unit
 * tested; the logic is in `parsePage`, `listRecipes` and `RecipeList`, which
 * are.
 */
export const RecipeListContent = async ({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>;
}) => {
  const [user, query] = await Promise.all([requireCurrentUser(), searchParams]);
  const page = parsePage(query.page);
  const { recipes, hasNextPage } = await listRecipes(user.id, page);

  return <RecipeList recipes={recipes} page={page} hasNextPage={hasNextPage} />;
};
