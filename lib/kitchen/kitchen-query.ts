import type { IngredientLocale } from '@/lib/ingredients/ingredient-matcher';
import { STORAGE_LOCATIONS, type StorageLocation } from './storage-locations';

/** The place in the URL, or the fridge when the URL names none we know. */
export const placeOf = (value: string | undefined): StorageLocation =>
  STORAGE_LOCATIONS.find(place => place === value) ?? 'fridge';

/**
 * The language of the dictionary for the page: Bulgarian for `bg`, and English
 * for every other locale (the app has only these two).
 */
export const ingredientLocaleOf = (locale: string): IngredientLocale =>
  locale === 'bg' ? 'bg' : 'en';
