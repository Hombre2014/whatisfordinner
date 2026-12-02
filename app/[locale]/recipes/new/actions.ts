'use server';

import { hasLocale } from 'next-intl';
import { revalidatePath } from 'next/cache';
import { redirect } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import {
  EMPTY_RECIPE_FORM_STATE,
  type RecipeFormState,
} from '@/lib/recipes/recipe-form-state';
import { readRecipeForm, validateRecipeForm } from '@/lib/recipes/recipe-input';
import { createRecipe } from '@/lib/recipes/recipe-store';
import { requireCurrentUser } from '@/lib/users/require-user';

/**
 * Saves a new recipe for the signed-in user, then opens it.
 *
 * Order: authenticate, validate, act, revalidate. The owner is always the
 * signed-in user; nothing about the owner comes from the form.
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

  let recipeId: string;
  try {
    recipeId = await createRecipe(user.id, checked.data);
  } catch {
    // Never log the error here: it can contain the submitted recipe text.
    return {
      ...EMPTY_RECIPE_FORM_STATE,
      formError: 'saveFailed',
      values,
      attempt,
    };
  }

  // The page language comes from the form, but only a supported one is used.
  const submitted = formData.get('locale');
  const locale = hasLocale(routing.locales, submitted)
    ? submitted
    : routing.defaultLocale;

  revalidatePath(`/${locale}/recipes`);
  // Returned, not just called: TypeScript only knows `never` this way here.
  return redirect({ href: `/recipes/${recipeId}`, locale });
}
