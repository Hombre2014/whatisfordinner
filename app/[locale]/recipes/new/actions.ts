'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from '@/i18n/navigation';
import { readFormLocale } from '@/lib/recipes/form-locale';
import {
  EMPTY_RECIPE_FORM_STATE,
  type RecipeFormState,
} from '@/lib/recipes/recipe-form-state';
import { readRecipeForm, validateRecipeForm } from '@/lib/recipes/recipe-input';
import {
  discardUnsavedPhoto,
  prepareRecipePhoto,
} from '@/lib/recipes/recipe-photo';
import { createRecipe } from '@/lib/recipes/recipe-store';
import { requireCurrentUser } from '@/lib/users/require-user';

/**
 * Saves a new recipe for the signed-in user, then opens it.
 *
 * Order: authenticate, validate, upload the photo, act, revalidate. The owner
 * is always the signed-in user; nothing about the owner comes from the form.
 */
export async function createRecipeAction(
  previous: RecipeFormState,
  formData: FormData
): Promise<RecipeFormState> {
  const user = await requireCurrentUser();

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

  // Uploaded only now, so a form with mistakes in it uploads nothing.
  const photo = await prepareRecipePhoto(formData);
  if (!photo.ok) {
    return {
      ...EMPTY_RECIPE_FORM_STATE,
      formError: photo.error,
      values,
      attempt,
    };
  }

  let recipeId: string;
  try {
    recipeId = await createRecipe(
      user.id,
      checked.data,
      photo.image ?? undefined
    );
  } catch {
    // Probably not saved, so the photo would have no owner. But a commit can
    // succeed and its answer get lost, so this checks before it deletes.
    await discardUnsavedPhoto(user.id, photo.image?.publicId ?? null);
    // Never log the error here: it can contain the submitted recipe text.
    return {
      ...EMPTY_RECIPE_FORM_STATE,
      formError: 'saveFailed',
      values,
      attempt,
    };
  }

  const locale = readFormLocale(formData);

  revalidatePath(`/${locale}/recipes`);
  // Returned, not just called: TypeScript only knows `never` this way here.
  return redirect({ href: `/recipes/${recipeId}`, locale });
}
