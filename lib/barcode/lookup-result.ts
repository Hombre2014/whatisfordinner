/** What a barcode lookup tells the kitchen form. Client-safe. */
import type { UnitKey } from '@/lib/ingredients/units';

/** The fields a scan fills in; the user can change each before saving. */
export interface BarcodePrefill {
  name: string;
  quantity: number | null;
  unit: UnitKey | null;
  ingredientId: string | null;
}

export type BarcodeLookupResult =
  | { status: 'invalid' }
  /** `remembered`: what this user saved last time. `found`: Open Food Facts. */
  | {
      status: 'remembered' | 'found';
      barcode: string;
      prefill: BarcodePrefill;
    }
  /** No product, or the lookup could not be made: the user types the item. */
  | { status: 'notFound' | 'busy' | 'unavailable'; barcode: string };

export type BarcodeLookupAction = (
  code: string,
  locale: string
) => Promise<BarcodeLookupResult>;
