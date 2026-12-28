'use server';

import { revalidatePath } from 'next/cache';
import { lookupBarcode } from '@/lib/barcode/lookup';
import type { BarcodeLookupResult } from '@/lib/barcode/lookup-result';
import { ingredientLocaleOf } from '@/lib/kitchen/kitchen-query';
import {
  addEquipment,
  removeEquipment,
  saveEquipment,
} from '@/lib/equipment/equipment-save';
import type {
  AddEquipmentState,
  RemoveEquipmentState,
  SaveEquipmentState,
} from '@/lib/equipment/equipment-state';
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

/** What to fill in for a barcode the signed-in user scanned or typed. */
export async function lookupBarcodeAction(
  code: string,
  locale: string
): Promise<BarcodeLookupResult> {
  const user = await requireCurrentUser();
  return lookupBarcode(user.id, code, ingredientLocaleOf(locale));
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

/** Saves which standard equipment the signed-in user has. */
export async function saveEquipmentAction(
  _previous: SaveEquipmentState,
  formData: FormData
): Promise<SaveEquipmentState> {
  const user = await requireCurrentUser();
  const locale = readFormLocale(formData);
  const state = await saveEquipment(user.id, formData);
  if (state?.ok) revalidatePath(`/${locale}/kitchen`);
  return state;
}

/** Adds an item the signed-in user named. */
export async function addEquipmentAction(
  previous: AddEquipmentState,
  formData: FormData
): Promise<AddEquipmentState> {
  const user = await requireCurrentUser();
  const locale = readFormLocale(formData);
  const state = await addEquipment(user.id, formData, previous);
  if (state?.error === null) revalidatePath(`/${locale}/kitchen`);
  return state;
}

/** Removes one of the signed-in user's own items. */
export async function removeEquipmentAction(
  _previous: RemoveEquipmentState,
  formData: FormData
): Promise<RemoveEquipmentState> {
  const user = await requireCurrentUser();
  const locale = readFormLocale(formData);
  const state = await removeEquipment(user.id, formData);
  revalidatePath(`/${locale}/kitchen`);
  return state;
}
