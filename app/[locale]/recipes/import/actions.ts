'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from '@/i18n/navigation';
import { readFormLocale } from '@/lib/recipes/form-locale';
import { copyRecipeImage } from '@/lib/recipes/import/import-image';
import {
  checkImportForm,
  readImportForm,
  type ImportFormError,
  type ImportFormState,
} from '@/lib/recipes/import/import-form';
import {
  fetchRecipePage,
  readRecipeFromHtml,
} from '@/lib/recipes/import/read-recipe-page';
import { discardUnsavedPhoto } from '@/lib/recipes/recipe-photo';
import {
  createRecipe,
  findRecipeBySourceUrl,
} from '@/lib/recipes/recipe-store';
import { requireCurrentUser } from '@/lib/users/require-user';

/**
 * Imports a recipe from a web page (or from page HTML the user pasted), saves
 * it for the signed-in user and opens it.
 *
 * Order: authenticate, validate the form, look for a duplicate, fetch and read
 * the page, copy the photo, save, revalidate. The page and everything in it is
 * untrusted: it is fetched by the safe fetcher and validated like a form. The
 * owner is always the signed-in user.
 */
export async function importRecipeAction(
  previous: ImportFormState,
  formData: FormData
): Promise<ImportFormState> {
  const user = await requireCurrentUser();

  const values = readImportForm(formData);
  const attempt = previous.attempt + 1;
  const fail = (
    error: ImportFormError,
    duplicateId: string | null = null
  ): ImportFormState => ({ error, duplicateId, ...values, attempt });

  const checked = checkImportForm(values);
  if (!checked.ok) return fail(checked.error);

  const locale = readFormLocale(formData);

  // Before any download: a page that is already in the library is not fetched.
  const existing = await findRecipeBySourceUrl(user.id, checked.url);
  if (existing) return fail('duplicate', existing);

  let html: string;
  let pageUrl: string | null = checked.url === '' ? null : checked.url;
  if (checked.mode === 'html') {
    html = checked.html;
  } else {
    const page = await fetchRecipePage(checked.url);
    if (!page.ok) return fail(page.error);
    html = page.html;
    pageUrl = page.url;
    // The address may have changed through redirects.
    const moved = await findRecipeBySourceUrl(user.id, page.url);
    if (moved) return fail('duplicate', moved);
  }

  const read = readRecipeFromHtml(html, {
    pageUrl,
    sourceUrl: checked.url,
    uiLocale: locale,
  });
  if (!read.ok) return fail(read.error);

  // A picture that cannot be copied does not stop the import.
  const image = read.imageUrl ? await copyRecipeImage(read.imageUrl) : null;

  let recipeId: string;
  try {
    recipeId = await createRecipe(user.id, read.input, image ?? undefined);
  } catch {
    // A thrown save may still have been committed, so this checks first.
    await discardUnsavedPhoto(user.id, image?.publicId ?? null);
    // Never log the error: it can contain the imported recipe text.
    return fail('saveFailed');
  }

  revalidatePath(`/${locale}/recipes`);
  return redirect({ href: `/recipes/${recipeId}`, locale });
}
