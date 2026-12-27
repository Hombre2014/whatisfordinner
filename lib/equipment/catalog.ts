/**
 * The standard kitchen equipment, in the order it is shown. The keys are
 * stored for users and recipes; the names are in `messages/*.json`
 * (`Equipment`). Client-safe: no database code.
 */
export const EQUIPMENT_KEYS = [
  'oven',
  'stove',
  'grill',
  'air-fryer',
  'microwave',
  'mixer',
  'food-processor',
  'blender',
  'slow-cooker',
  'pressure-cooker',
  'toaster',
  'rice-cooker',
  'bread-maker',
  'waffle-iron',
  'deep-fryer',
  'steamer',
] as const;

export type EquipmentKey = (typeof EQUIPMENT_KEYS)[number];

/** The stored values that are standard keys, in catalog order, once each. */
export const equipmentKeysOf = (values: readonly string[]): EquipmentKey[] => {
  const given = new Set(values);
  return EQUIPMENT_KEYS.filter(key => given.has(key));
};
