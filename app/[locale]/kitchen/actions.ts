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

/** Removes one of the signed-in user's items. */
export async function deleteStorageItemAction(
  formData: FormData
): Promise<void> {
  const user = await requireCurrentUser();
  const locale = readFormLocale(formData);
  if (await removeStorageItem(user.id, formData)) {
    revalidatePath(`/${locale}/kitchen`);
  }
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
