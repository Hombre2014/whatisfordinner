import type { IngredientLocale } from '@/lib/ingredients/ingredient-matcher';
import { STORAGE_LOCATIONS, type StorageLocation } from './storage-locations';

/** The tabs of the kitchen: the places food is kept, and the equipment. */
export const KITCHEN_TABS = [...STORAGE_LOCATIONS, 'equipment'] as const;
export type KitchenTab = StorageLocation | 'equipment';

/** The tab in the URL, or the fridge when the URL names none we know. */
export const tabOf = (value: string | undefined): KitchenTab =>
  KITCHEN_TABS.find(tab => tab === value) ?? 'fridge';

/**
 * The language of the dictionary for the page: Bulgarian for `bg`, and English
 * for every other locale (the app has only these two).
 */
export const ingredientLocaleOf = (locale: string): IngredientLocale =>
  locale === 'bg' ? 'bg' : 'en';
