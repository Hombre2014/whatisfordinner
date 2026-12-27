import { describe, expect, it } from 'vitest';
import type { StorageItemRow } from '@/lib/db/schema';
import { toStorageItemView, unitKeyOf } from './storage-view';

const row = (overrides: Partial<StorageItemRow> = {}): StorageItemRow => ({
  id: 'a',
  userId: 'u',
  location: 'pantry',
  ingredientId: null,
  name: 'Rice',
  quantity: 2,
  unit: 'kg',
  expiresOn: '2026-12-27',
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

describe('toStorageItemView', () => {
  it('adds the expiry state for the day', () => {
    expect(toStorageItemView(row(), '2026-12-26')).toMatchObject({
      name: 'Rice',
      unit: 'kg',
      expiry: 'soon',
    });
  });

  it('keeps an item with no date and no unit', () => {
    expect(
      toStorageItemView(row({ expiresOn: null, unit: null }), '2026-12-26')
    ).toMatchObject({ expiresOn: null, unit: null, expiry: 'none' });
  });
});

describe('unitKeyOf', () => {
  it('turns an unknown stored unit into no unit', () => {
    expect(unitKeyOf('bushel')).toBeNull();
    expect(unitKeyOf('g')).toBe('g');
  });
});
