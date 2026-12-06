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
import {
  discardPhoto,
  discardUnsavedPhoto,
  prepareRecipePhoto,
  readRemovePhoto,
} from '@/lib/recipes/recipe-photo';
import {
  ownsRecipe,
  updateRecipe,
  type ImageChange,
} from '@/lib/recipes/recipe-store';
import { requireCurrentUser } from '@/lib/users/require-user';

const recipeIdSchema = z.uuid();

/**
 * Saves the changes to one of the signed-in user's recipes, then opens it. The
 * page binds the recipe id (`updateRecipeAction.bind(null, id)`).
 *
 * Order: authenticate, validate, authorize, upload the photo, act, revalidate.
 * The bound id is still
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

  // Authorize before the upload, so a request for someone else's recipe costs
  // no upload. `updateRecipe` checks the owner again in the write itself.
  let owns: boolean;
  try {
    owns = await ownsRecipe(user.id, recipeId);
  } catch {
    // Same recoverable answer as a failed save: the form keeps what was typed.
    // Never log the error here: it can contain the submitted recipe text.
    return {
      ...EMPTY_RECIPE_FORM_STATE,
      formError: 'saveFailed',
      values,
      attempt,
    };
  }
  // Outside the `try`: a recipe that is not the user's is not an error to retry.
  if (!owns) notFound();

  // Uploaded only now, so a form with mistakes in it uploads nothing. A new
  // photo wins over "remove the photo".
  const photo = await prepareRecipePhoto(formData);
  if (!photo.ok) {
    return {
      ...EMPTY_RECIPE_FORM_STATE,
      formError: photo.error,
      values,
      attempt,
    };
  }
  const image: ImageChange = photo.image
    ? { kind: 'set', ...photo.image }
    : readRemovePhoto(formData)
      ? { kind: 'remove' }
      : { kind: 'keep' };

  let result: Awaited<ReturnType<typeof updateRecipe>>;
  try {
    result = await updateRecipe(user.id, recipeId, checked.data, image);
  } catch {
    // Probably not saved, so the new photo would have no owner. But a commit
    // can succeed and its answer get lost, so this checks before it deletes.
    await discardUnsavedPhoto(user.id, photo.image?.publicId ?? null);
    // Never log the error here: it can contain the submitted recipe text.
    return {
      ...EMPTY_RECIPE_FORM_STATE,
      formError: 'saveFailed',
      values,
      attempt,
    };
  }
  if (!result) {
    await discardPhoto(photo.image?.publicId ?? null);
    notFound();
  }
  // The old photo is deleted only after the change is saved.
  await discardPhoto(result.replacedImageId);

  const locale = readFormLocale(formData);
  revalidatePath(`/${locale}/recipes`);
  revalidatePath(`/${locale}/recipes/${recipeId}`);
  revalidatePath(`/${locale}/recipes/${recipeId}/edit`);
  // Returned, not just called: TypeScript only knows `never` this way here.
  return redirect({ href: `/recipes/${recipeId}`, locale });
}
