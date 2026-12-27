import type { StorageItemRow } from '@/lib/db/schema';
import { UNIT_KEYS, type UnitKey } from '@/lib/ingredients/units';
import { expiryState, type ExpiryState } from './expiry';
import type { StorageItemValues } from './storage-form-values';

/** A stored item with its expiry state for the given day. */
export interface StorageItemView extends StorageItemValues {
  expiry: ExpiryState;
}

/**
 * The stored unit as a unit key. The column is free text, so a value that is
 * not a known key (written by another tool, say) shows as no unit.
 */
export const unitKeyOf = (value: string | null): UnitKey | null =>
  UNIT_KEYS.find(key => key === value) ?? null;

/** The row as the list shows it, with its expiry state on `today`. */
export const toStorageItemView = (
  row: StorageItemRow,
  today: string
): StorageItemView => ({
  id: row.id,
  location: row.location,
  name: row.name,
  ingredientId: row.ingredientId,
  quantity: row.quantity,
  unit: unitKeyOf(row.unit),
  expiresOn: row.expiresOn,
  expiry: expiryState(row.expiresOn, today),
});
