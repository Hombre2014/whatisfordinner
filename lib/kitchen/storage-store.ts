import { and, asc, eq } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import {
  storageItems,
  type StorageItemRow,
  type StorageLocation,
} from '@/lib/db/schema';
import { getIngredientMatcher } from '@/lib/ingredients/ingredient-dictionary';
import type { IngredientLocale } from '@/lib/ingredients/ingredient-matcher';
import { isStorageId, type StorageItemInput } from './storage-input';

/**
 * The items kept in one place, the ones expiring first at the top. Items with
 * no date come last. Every query is scoped by the user's id.
 */
export const listStorageItems = (
  userId: string,
  location: StorageLocation
): Promise<StorageItemRow[]> =>
  getDb()
    .select()
    .from(storageItems)
    .where(
      and(eq(storageItems.userId, userId), eq(storageItems.location, location))
    )
    .orderBy(asc(storageItems.expiresOn), asc(storageItems.name));

/**
 * The dictionary ingredient for an item: the one picked in the form, else the
 * one the typed name matches, else `null`. A missing dictionary (it could not
 * be loaded) saves the item unlinked, the same as a recipe line.
 */
const resolveIngredient = async (
  input: StorageItemInput,
  locale: IngredientLocale
): Promise<string | null> => {
  if (input.ingredientId !== null) return input.ingredientId;
  const matcher = await getIngredientMatcher();
  return matcher?.match(input.name, locale) ?? null;
};

const columnsOf = (input: StorageItemInput, ingredientId: string | null) => ({
  location: input.location,
  ingredientId,
  name: input.name,
  quantity: input.quantity,
  unit: input.unit,
  expiresOn: input.expiresOn,
});

/** Adds an item for the user and returns its id. */
export const createStorageItem = async (
  userId: string,
  input: StorageItemInput,
  locale: IngredientLocale
): Promise<string> => {
  const ingredientId = await resolveIngredient(input, locale);
  const [row] = await getDb()
    .insert(storageItems)
    .values({ userId, ...columnsOf(input, ingredientId) })
    .returning({ id: storageItems.id });
  return row.id;
};

/**
 * Changes one of the user's items. Returns `false` when there is no such item
 * of this user (missing, or someone else's: the same answer, so nothing is
 * revealed).
 */
export const updateStorageItem = async (
  userId: string,
  itemId: string,
  input: StorageItemInput,
  locale: IngredientLocale
): Promise<boolean> => {
  if (!isStorageId(itemId)) return false;
  const ingredientId = await resolveIngredient(input, locale);
  const rows = await getDb()
    .update(storageItems)
    .set({ ...columnsOf(input, ingredientId), updatedAt: new Date() })
    .where(and(eq(storageItems.id, itemId), eq(storageItems.userId, userId)))
    .returning({ id: storageItems.id });
  return rows.length > 0;
};

/** Removes one of the user's items. `false` when there is no such item. */
export const deleteStorageItem = async (
  userId: string,
  itemId: string
): Promise<boolean> => {
  if (!isStorageId(itemId)) return false;
  const rows = await getDb()
    .delete(storageItems)
    .where(and(eq(storageItems.id, itemId), eq(storageItems.userId, userId)))
    .returning({ id: storageItems.id });
  return rows.length > 0;
};
