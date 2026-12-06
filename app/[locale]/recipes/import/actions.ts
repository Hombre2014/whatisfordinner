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
  ): ImportFormState => ({ error, duplicateId, url: values.url, attempt });

  // A failed lookup is an answer the form can show, not an unhandled error
  // (sign-in redirects happen above, outside this).
  const findDuplicate = async (
    address: string
  ): Promise<{ id: string | null } | null> => {
    try {
      return { id: await findRecipeBySourceUrl(user.id, address) };
    } catch {
      // Never log the error: it can contain the imported address.
      return null;
    }
  };

  const checked = checkImportForm(values);
  if (!checked.ok) return fail(checked.error);

  const locale = readFormLocale(formData);

  // Before any download: a page that is already in the library is not fetched.
  const existing = await findDuplicate(checked.url);
  if (existing === null) return fail('saveFailed');
  if (existing.id) return fail('duplicate', existing.id);

  let html: string;
  let pageUrl: string | null = checked.url === '' ? null : checked.url;
  // The link kept with the recipe. For a download it is the address the page
  // was read from, after redirects, so the stored key is the one the check
  // below uses and importing that address later is found as a duplicate.
  let sourceUrl = checked.url;
  if (checked.mode === 'html') {
    html = checked.html;
  } else {
    const page = await fetchRecipePage(checked.url);
    if (!page.ok) return fail(page.error);
    html = page.html;
    pageUrl = page.url;
    sourceUrl = page.url;
    // The address may have changed through redirects.
    const moved = await findDuplicate(page.url);
    if (moved === null) return fail('saveFailed');
    if (moved.id) return fail('duplicate', moved.id);
  }

  const read = readRecipeFromHtml(html, {
    pageUrl,
    sourceUrl,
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
