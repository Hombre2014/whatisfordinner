'use server';

import { notFound } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { redirect } from '@/i18n/navigation';
import { readFormLocale } from '@/lib/recipes/form-locale';
import {
  EMPTY_RECIPE_FORM_STATE,
  type RecipeFormState,
} from '@/lib/recipes/recipe-form-state';
import { readRecipeForm, validateRecipeForm } from '@/lib/recipes/recipe-input';
import { updateRecipe } from '@/lib/recipes/recipe-store';
import { requireCurrentUser } from '@/lib/users/require-user';

const recipeIdSchema = z.uuid();

/**
 * Saves the changes to one of the signed-in user's recipes, then opens it. The
 * page binds the recipe id (`updateRecipeAction.bind(null, id)`).
 *
 * Order: authenticate, validate, act, revalidate. The bound id is still
 * untrusted input (a Server Action can be called with any arguments), so it is
 * checked as a UUID first. The owner is always the signed-in user, and
 * `updateRecipe` only touches a recipe that user owns: an id that is not a
 * UUID, a missing recipe and someone else's recipe all show the not-found
 * page.
 */
export async function updateRecipeAction(
  recipeId: string,
  previous: RecipeFormState,
  formData: FormData
): Promise<RecipeFormState> {
  const user = await requireCurrentUser();

  if (!recipeIdSchema.safeParse(recipeId).success) notFound();

  const values = readRecipeForm(formData);
  const checked = validateRecipeForm(values);
  const attempt = previous.attempt + 1;
  if (!checked.ok) {
    return {
      ...EMPTY_RECIPE_FORM_STATE,
      errors: checked.errors,
      values,
      attempt,
    };
  }

  let found: boolean;
  try {
    found = await updateRecipe(user.id, recipeId, checked.data);
  } catch {
    // Never log the error here: it can contain the submitted recipe text.
    return {
      ...EMPTY_RECIPE_FORM_STATE,
      formError: 'saveFailed',
      values,
      attempt,
    };
  }
  if (!found) notFound();

  const locale = readFormLocale(formData);
  revalidatePath(`/${locale}/recipes`);
  revalidatePath(`/${locale}/recipes/${recipeId}`);
  // Returned, not just called: TypeScript only knows `never` this way here.
  return redirect({ href: `/recipes/${recipeId}`, locale });
}
