import { getIngredientMatcher } from '@/lib/ingredients/ingredient-dictionary';
import type { IngredientLocale } from '@/lib/ingredients/ingredient-matcher';
import { normalizeBarcode } from './barcode';
import {
  cacheProduct,
  findCachedProduct,
  findUserBarcodeItem,
} from './barcode-store';
import type { BarcodeLookupResult } from './lookup-result';
import { fetchProduct, type Product } from './open-food-facts';

/**
 * The dictionary ingredient of a product: by its name, else by its categories,
 * the most specific first. A guess, which the user sees before saving.
 */
const matchIngredient = async (
  name: string,
  categories: readonly string[],
  locale: IngredientLocale
): Promise<string | null> => {
  const matcher = await getIngredientMatcher();
  if (!matcher) return null;
  let found = matcher.match(name, locale);
  for (let i = categories.length - 1; i >= 0 && found === null; i--) {
    found = matcher.match(categories[i], 'en');
  }
  return found;
};

/**
 * What to fill in for a barcode: the user's own earlier choice, else the cached
 * product, else Open Food Facts.
 */
export const lookupBarcode = async (
  userId: string,
  code: unknown,
  locale: IngredientLocale
): Promise<BarcodeLookupResult> => {
  const barcode = normalizeBarcode(code);
  if (barcode === null) return { status: 'invalid' };
  try {
    const own = await findUserBarcodeItem(userId, barcode);
    if (own) {
      const ingredientId =
        own.ingredientId ?? (await matchIngredient(own.name, [], locale));
      return {
        status: 'remembered',
        barcode,
        prefill: { ...own, ingredientId },
      };
    }

    let product: Product | null = await findCachedProduct(barcode);
    if (!product) {
      const fetched = await fetchProduct(barcode);
      if (fetched.status !== 'found') return { ...fetched, barcode };
      product = fetched.product;
      // The cache only saves a later call: the product is here either way.
      await cacheProduct(barcode, product).catch(() => {});
    }
    const name =
      (locale === 'bg' ? product.nameBg : product.nameEn) ?? product.name;
    return {
      status: 'found',
      barcode,
      prefill: {
        name,
        quantity: product.quantity,
        unit: product.unit,
        ingredientId: await matchIngredient(name, product.categories, locale),
      },
    };
  } catch {
    // Never log here: the error can carry connection details.
    return { status: 'unavailable', barcode };
  }
};
