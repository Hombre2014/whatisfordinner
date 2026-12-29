/**
 * Reads one product from Open Food Facts (server only). No key is needed; the
 * data is under the Open Database License, so the form credits the source.
 * https://openfoodfacts.github.io/openfoodfacts-server/api/
 */
import { z } from 'zod';
import packageJson from '@/package.json';
import type { UnitKey } from '@/lib/ingredients/units';
import { readLimitedJson } from '@/lib/net/read-limited-json';

const API = 'https://world.openfoodfacts.org/api/v3.6/product';
const FIELDS = [
  'product_name',
  'product_name_en',
  'product_name_bg',
  'product_quantity',
  'product_quantity_unit',
  'categories_tags',
].join(',');
const TIMEOUT_MS = 8000;
/** A real answer is under a kilobyte with the few fields asked for. */
const MAX_RESPONSE_BYTES = 64 * 1024;
const MAX_NAME_LENGTH = 100;
const MAX_QUANTITY = 1_000_000;

/** What we keep of a product. */
export interface Product {
  name: string;
  nameEn: string | null;
  nameBg: string | null;
  quantity: number | null;
  unit: UnitKey | null;
  /** English category names, from the broadest to the most specific. */
  categories: string[];
}

export type ProductResult =
  | { status: 'found'; product: Product }
  | { status: 'notFound' | 'busy' | 'unavailable' };

// Anyone can edit Open Food Facts, so a field of the wrong kind is dropped
// rather than failing the whole product.
const text = z.string().optional().catch(undefined);
const responseSchema = z.object({
  product: z.object({
    product_name: text,
    product_name_en: text,
    product_name_bg: text,
    product_quantity: z
      .union([z.number(), z.string()])
      .optional()
      .catch(undefined),
    product_quantity_unit: text,
    categories_tags: z.array(z.string()).optional().catch(undefined),
  }),
});

const clean = (value: string | undefined): string | null =>
  value?.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH) || null;

const toProduct = (raw: z.infer<typeof responseSchema>['product']): Product => {
  const nameEn = clean(raw.product_name_en);
  const nameBg = clean(raw.product_name_bg);
  const amount = Math.round(Number(raw.product_quantity) * 1000) / 1000;
  const unit = (['g', 'ml'] as const).find(
    key => key === raw.product_quantity_unit
  );
  // An amount with a unit we do not have would mean something else without it.
  const usable = unit !== undefined && amount > 0 && amount <= MAX_QUANTITY;
  return {
    name: clean(raw.product_name) ?? nameEn ?? nameBg ?? '',
    nameEn,
    nameBg,
    quantity: usable ? amount : null,
    unit: usable ? unit : null,
    categories: (raw.categories_tags ?? []).flatMap(tag =>
      tag.startsWith('en:') ? [tag.slice(3).replace(/-/g, ' ')] : []
    ),
  };
};

/** Open Food Facts asks every app to say who it is and how to reach us. */
const userAgent = (): string => {
  const contact = process.env.OPENFOODFACTS_CONTACT_EMAIL;
  const app = `${packageJson.name}/${packageJson.version}`;
  return contact ? `${app} (${contact})` : app;
};

/** `barcode` must be normalized (digits only): it becomes part of the URL. */
export const fetchProduct = async (barcode: string): Promise<ProductResult> => {
  try {
    const response = await fetch(`${API}/${barcode}.json?fields=${FIELDS}`, {
      headers: { 'User-Agent': userAgent() },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
      redirect: 'error',
    });
    if (response.status === 404) return { status: 'notFound' };
    // Over the limit of 15 product reads a minute.
    if (response.status === 429 || response.status === 503) {
      return { status: 'busy' };
    }
    if (!response.ok) return { status: 'unavailable' };
    const parsed = responseSchema.safeParse(
      await readLimitedJson(response, MAX_RESPONSE_BYTES)
    );
    return parsed.success
      ? { status: 'found', product: toProduct(parsed.data.product) }
      : { status: 'unavailable' };
  } catch {
    return { status: 'unavailable' };
  }
};
