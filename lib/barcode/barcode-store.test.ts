// @vitest-environment node
import type { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const holder = vi.hoisted(() => ({
  rows: [] as unknown[],
  where: vi.fn(),
  values: vi.fn(),
  conflict: vi.fn(),
}));
vi.mock('@/lib/db', () => ({
  getDb: () => ({
    select: () => ({
      from: () => ({
        where: (condition: unknown) => {
          holder.where(condition);
          return { limit: () => Promise.resolve(holder.rows) };
        },
      }),
    }),
    insert: () => ({
      values: (values: unknown) => {
        holder.values(values);
        return {
          onConflictDoUpdate: holder.conflict,
          onConflictDoNothing: holder.conflict,
        };
      },
    }),
  }),
}));

const {
  cacheProduct,
  findCachedProduct,
  findUserBarcodeItem,
  rememberBarcodeItem,
} = await import('./barcode-store');

const item = { name: 'Milk', quantity: 1, unit: null, ingredientId: null };

beforeEach(() => {
  holder.rows = [];
  vi.clearAllMocks();
});

describe('barcode store', () => {
  it('reads only the item of this user', async () => {
    holder.rows = [item];

    await expect(findUserBarcodeItem('user-1', '96385074')).resolves.toEqual(
      item
    );
    const { params } = new PgDialect().sqlToQuery(
      holder.where.mock.calls[0][0] as SQL
    );
    expect(params).toEqual(['user-1', '96385074']);
  });

  it('saves the choice under the user, replacing an earlier one', async () => {
    await rememberBarcodeItem('user-1', '96385074', item);

    expect(holder.values).toHaveBeenCalledWith({
      userId: 'user-1',
      barcode: '96385074',
      ...item,
    });
    expect(holder.conflict).toHaveBeenCalledWith(
      expect.objectContaining({ set: expect.objectContaining(item) })
    );
  });

  it('returns the cached product, or nothing', async () => {
    await expect(findCachedProduct('96385074')).resolves.toBeNull();
    await expect(findUserBarcodeItem('user-1', '96385074')).resolves.toBeNull();

    const product = {
      name: 'Milk',
      nameEn: null,
      nameBg: null,
      quantity: null,
      unit: null,
      categories: [],
    };
    holder.rows = [{ barcode: '96385074', ...product }];
    await expect(findCachedProduct('96385074')).resolves.toEqual(product);

    await cacheProduct('96385074', product);
    expect(holder.values).toHaveBeenCalledWith({
      barcode: '96385074',
      ...product,
    });
  });
});
