import { listRecipes } from '@/lib/recipes/recipe-store';
import { requireCurrentUser } from '@/lib/users/require-user';
import { RecipeList } from './RecipeList';

/**
 * Loads the signed-in user's recipes. It reads the request, so the page wraps
 * it in `<Suspense>`. Async Server Components cannot be unit tested; the
 * logic is in `listRecipes` and `RecipeList`, which are.
 */
export const RecipeListContent = async () => {
  const user = await requireCurrentUser();
  return <RecipeList recipes={await listRecipes(user.id)} />;
};
