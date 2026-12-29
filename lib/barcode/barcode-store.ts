import { and, eq } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { barcodeProducts, userBarcodeItems } from '@/lib/db/schema';
import type { UnitKey } from '@/lib/ingredients/units';
import type { BarcodePrefill } from './lookup-result';
import type { Product } from './open-food-facts';

/** What this user saved for the barcode last time. Scoped by the user's id. */
export const findUserBarcodeItem = async (
  userId: string,
  barcode: string
): Promise<BarcodePrefill | null> => {
  const [row] = await getDb()
    .select({
      name: userBarcodeItems.name,
      quantity: userBarcodeItems.quantity,
      unit: userBarcodeItems.unit,
      ingredientId: userBarcodeItems.ingredientId,
    })
    .from(userBarcodeItems)
    .where(
      and(
        eq(userBarcodeItems.userId, userId),
        eq(userBarcodeItems.barcode, barcode)
      )
    )
    .limit(1);
  return row ? { ...row, unit: row.unit as UnitKey | null } : null;
};

/** Keeps what the user saved for a barcode, replacing the earlier choice. */
export const rememberBarcodeItem = async (
  userId: string,
  barcode: string,
  item: BarcodePrefill
): Promise<void> => {
  const { name, quantity, unit, ingredientId } = item;
  const values = { name, quantity, unit, ingredientId };
  await getDb()
    .insert(userBarcodeItems)
    .values({ userId, barcode, ...values })
    .onConflictDoUpdate({
      target: [userBarcodeItems.userId, userBarcodeItems.barcode],
      set: { ...values, updatedAt: new Date() },
    });
};

/** A product fetched before, by anyone: it is public data. */
export const findCachedProduct = async (
  barcode: string
): Promise<Product | null> => {
  const [row] = await getDb()
    .select()
    .from(barcodeProducts)
    .where(eq(barcodeProducts.barcode, barcode))
    .limit(1);
  if (!row) return null;
  const { name, nameEn, nameBg, quantity, categories } = row;
  const unit = row.unit as UnitKey | null;
  return { name, nameEn, nameBg, quantity, unit, categories };
};

export const cacheProduct = async (
  barcode: string,
  product: Product
): Promise<void> => {
  await getDb()
    .insert(barcodeProducts)
    .values({ barcode, ...product })
    .onConflictDoNothing();
};
