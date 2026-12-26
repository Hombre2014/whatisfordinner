import type { StorageLocation } from '@/lib/db/schema';
import type { UnitKey } from '@/lib/ingredients/units';
import type { StorageFormValues } from './storage-input';

/** A stored item, as the kitchen page passes it to the client. */
export interface StorageItemValues {
  id: string;
  location: StorageLocation;
  name: string;
  ingredientId: string | null;
  quantity: number | null;
  unit: UnitKey | null;
  /** `YYYY-MM-DD`, or `null`. */
  expiresOn: string | null;
}

/**
 * The form fields that show an item: the values as text, as the user would
 * type them. With no item (a new one) the fields are empty.
 */
export const formValuesOf = (
  item: StorageItemValues | null,
  location: StorageLocation
): StorageFormValues => ({
  location,
  name: item?.name ?? '',
  quantity: item?.quantity == null ? '' : String(item.quantity),
  unit: item?.unit ?? '',
  expiresOn: item?.expiresOn ?? '',
  ingredientId: item?.ingredientId ?? '',
});
