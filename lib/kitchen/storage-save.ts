import {
  createStorageItem,
  deleteStorageItem,
  updateStorageItem,
} from './storage-store';
import {
  readStorageForm,
  validateStorageForm,
  isStorageId,
  type StorageItemInput,
} from './storage-input';
import {
  EMPTY_STORAGE_FORM_STATE,
  type StorageFormState,
} from './storage-form-state';
import { normalizeBarcode } from '@/lib/barcode/barcode';
import { rememberBarcodeItem } from '@/lib/barcode/barcode-store';
import type { IngredientLocale } from '@/lib/ingredients/ingredient-matcher';

export { EMPTY_STORAGE_FORM_STATE, type StorageFormState };

/**
 * Keeps what was saved for a scanned barcode. The item is already stored, so a
 * failure here only means the next scan asks Open Food Facts again.
 */
const remember = async (
  userId: string,
  formData: FormData,
  item: StorageItemInput
) => {
  const barcode = normalizeBarcode(formData.get('barcode'));
  if (barcode === null) return;
  try {
    await rememberBarcodeItem(userId, barcode, item);
  } catch {
    // Never log here: the error can carry what the user typed.
  }
};

/**
 * Adds an item, or changes one when the form carries its `id`. The form's
 * values come back on a mistake, so the user does not retype them. Nothing
 * about the owner comes from the form: the caller passes the signed-in user.
 */
export const saveStorageItem = async (
  userId: string,
  formData: FormData,
  previous: StorageFormState,
  locale: IngredientLocale
): Promise<StorageFormState> => {
  const { values, errors: typeErrors } = readStorageForm(formData);
  const attempt = previous.attempt + 1;
  const checked = validateStorageForm(values);
  if (!checked.ok || Object.keys(typeErrors).length > 0) {
    return {
      attempt,
      errors: { ...(checked.ok ? {} : checked.errors), ...typeErrors },
      formError: null,
      values,
      saved: false,
    };
  }

  // No id (or an empty one) adds an item. Anything but text, such as a file,
  // is a bad identifier: it must not fall through to adding.
  const itemId = formData.get('id') ?? '';
  if (typeof itemId !== 'string') {
    return {
      attempt,
      errors: {},
      formError: 'notFound',
      values,
      saved: false,
    };
  }
  try {
    if (itemId !== '') {
      const updated = await updateStorageItem(
        userId,
        itemId,
        checked.data,
        locale
      );
      if (!updated) {
        return {
          attempt,
          errors: {},
          formError: 'notFound',
          values,
          saved: false,
        };
      }
    } else {
      await createStorageItem(userId, checked.data, locale);
      await remember(userId, formData, checked.data);
    }
  } catch {
    // Never log here: the error can carry what the user typed.
    return {
      attempt,
      errors: {},
      formError: 'saveFailed',
      values,
      saved: false,
    };
  }
  return { attempt, errors: {}, formError: null, values: null, saved: true };
};

/** Removes the item named in the form. `false` when there is no such item. */
export const removeStorageItem = (
  userId: string,
  formData: FormData
): Promise<boolean> => {
  const itemId = formData.get('id');
  if (typeof itemId !== 'string' || !isStorageId(itemId))
    return Promise.resolve(false);
  return deleteStorageItem(userId, itemId);
};
