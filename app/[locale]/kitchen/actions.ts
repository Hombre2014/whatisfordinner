'use server';

import { revalidatePath } from 'next/cache';
import { readFormLocale } from '@/lib/recipes/form-locale';
import { requireCurrentUser } from '@/lib/users/require-user';
import {
  saveCorrection,
  type CorrectionState,
} from '@/lib/kitchen/correction-save';
import {
  saveStorageItem,
  removeStorageItem,
  type StorageFormState,
} from '@/lib/kitchen/storage-save';
import type { DeleteItemState } from '@/lib/kitchen/storage-form-state';

/** Adds or changes one of the signed-in user's fridge, pantry or freezer items. */
export async function saveStorageItemAction(
  previous: StorageFormState,
  formData: FormData
): Promise<StorageFormState> {
  const user = await requireCurrentUser();
  const locale = readFormLocale(formData);
  const state = await saveStorageItem(user.id, formData, previous, locale);
  if (state.saved) revalidatePath(`/${locale}/kitchen`);
  return state;
}

/**
 * Removes one of the signed-in user's items. The list is revalidated whatever
 * happens, so an item already removed elsewhere leaves the screen too.
 */
export async function deleteStorageItemAction(
  _previous: DeleteItemState,
  formData: FormData
): Promise<DeleteItemState> {
  const user = await requireCurrentUser();
  const locale = readFormLocale(formData);
  let result: DeleteItemState;
  try {
    result = (await removeStorageItem(user.id, formData))
      ? { ok: true }
      : { ok: false, error: 'notFound' };
  } catch {
    // Never log here: the error can carry connection details.
    result = { ok: false, error: 'deleteFailed' };
  }
  revalidatePath(`/${locale}/kitchen`);
  return result;
}

/** Links one of the signed-in user's unlinked recipe lines to an ingredient. */
export async function correctLineAction(
  previous: CorrectionState,
  formData: FormData
): Promise<CorrectionState> {
  const user = await requireCurrentUser();
  const locale = readFormLocale(formData);
  const state = await saveCorrection(user.id, formData, previous);
  if (state.status === 'saved') {
    revalidatePath(`/${locale}/kitchen/corrections`);
    revalidatePath(`/${locale}/kitchen`);
  }
  return state;
}
