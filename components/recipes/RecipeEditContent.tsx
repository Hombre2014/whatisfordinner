import { notFound } from 'next/navigation';
import type { RecipeFormState } from '@/lib/recipes/recipe-form-state';
import { recipeToFormValues } from '@/lib/recipes/recipe-form-values';
import { getRecipe } from '@/lib/recipes/recipe-store';
import { requireCurrentUser } from '@/lib/users/require-user';
import { RecipeForm } from './RecipeForm';

/**
 * Loads one of the signed-in user's recipes into the edit form. A recipe that
 * does not exist, or belongs to someone else, shows the not-found page. It
 * reads the request, so the page wraps it in `<Suspense>`. Async Server
 * Components cannot be unit tested; the logic is in `getRecipe`,
 * `recipeToFormValues` and `RecipeForm`, which are.
 */
export const RecipeEditContent = async ({
  params,
  action,
}: {
  params: Promise<{ id: string }>;
  /** The save action; the recipe id is bound here, from the URL. */
  action: (
    recipeId: string,
    previous: RecipeFormState,
    formData: FormData
  ) => Promise<RecipeFormState>;
}) => {
  const { id } = await params;
  const user = await requireCurrentUser();
  const found = await getRecipe(user.id, id);
  if (!found) notFound();

  return (
    <RecipeForm
      action={action.bind(null, id)}
      recipe={{
        id,
        values: recipeToFormValues(found.recipe, found.ingredients),
        imagePublicId: found.recipe.imagePublicId,
      }}
    />
  );
};
