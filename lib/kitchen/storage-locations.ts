/**
 * Where a storage item is kept. A separate module, not the schema, so client
 * components can use the list without loading the database code.
 */
export const STORAGE_LOCATIONS = ['fridge', 'pantry', 'freezer'] as const;
export type StorageLocation = (typeof STORAGE_LOCATIONS)[number];
