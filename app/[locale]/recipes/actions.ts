'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { redirect } from '@/i18n/navigation';
import { readFormLocale } from '@/lib/recipes/form-locale';
import { discardPhoto } from '@/lib/recipes/recipe-photo';
import { deleteRecipe, setRecipeFavorite } from '@/lib/recipes/recipe-store';
import { requireCurrentUser } from '@/lib/users/require-user';

const recipeIdSchema = z.uuid();
const favoriteSchema = z.enum(['true', 'false']);

/** The recipe id a form was sent for, or `null` when it is not a UUID. */
const readRecipeId = (formData: FormData) => {
  const parsed = recipeIdSchema.safeParse(formData.get('recipeId'));
  return parsed.success ? parsed.data : null;
};

/**
 * Marks one of the signed-in user's recipes as a favorite, or removes the
 * mark, and refreshes the pages that show it. The form sends the new state
 * (`favorite=true|false`). Anything that does not validate, or a recipe the
 * user does not own, changes nothing.
 *
 * Order: authenticate, validate, act, revalidate.
 */
export async function setFavoriteAction(formData: FormData): Promise<void> {
  const user = await requireCurrentUser();

  const recipeId = readRecipeId(formData);
  const favorite = favoriteSchema.safeParse(formData.get('favorite'));
  if (recipeId === null || !favorite.success) return;

  const changed = await setRecipeFavorite(
    user.id,
    recipeId,
    favorite.data === 'true'
  );
  if (!changed) return;

  const locale = readFormLocale(formData);
  revalidatePath(`/${locale}/recipes`);
  revalidatePath(`/${locale}/recipes/${recipeId}`);
}

/**
 * Deletes one of the signed-in user's recipes, then opens the library. The
 * confirmation happens in the dialog before this form is sent. Deleting a
 * recipe that is already gone (a second tab, a double click) is not an error:
 * the user lands in the library either way.
 *
 * Order: authenticate, validate, act, revalidate.
 */
export async function deleteRecipeAction(formData: FormData): Promise<void> {
  const user = await requireCurrentUser();

  const recipeId = readRecipeId(formData);
  const locale = readFormLocale(formData);
  if (recipeId !== null) {
    const deleted = await deleteRecipe(user.id, recipeId);
    // After the row is gone, so a recipe never points at a deleted photo.
    await discardPhoto(deleted?.imagePublicId ?? null);
  }

  revalidatePath(`/${locale}/recipes`);
  return redirect({ href: '/recipes', locale });
}
