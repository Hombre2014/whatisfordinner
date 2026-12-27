// @vitest-environment node
import { PgDialect } from 'drizzle-orm/pg-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Call = { method: string; args: unknown[] };

const holder = vi.hoisted(() => ({
  db: undefined as unknown,
  calls: [] as { method: string; args: unknown[] }[],
  rows: [] as unknown[],
  matcher: null as null | { match: (name: string) => string | null },
}));

/** A builder that records each step and resolves to the rows the test set. */
const builder = (method: string) => {
  const query: Record<string, unknown> = {};
  const record =
    (name: string) =>
    (...args: unknown[]) => {
      holder.calls.push({ method: `${method}.${name}`, args });
      return query;
    };
  for (const name of [
    'from',
    'where',
    'orderBy',
    'limit',
    'set',
    'values',
    'returning',
    'onConflictDoNothing',
  ]) {
    query[name] = record(name);
  }
  query.then = (resolve: (rows: unknown[]) => unknown) =>
    Promise.resolve(holder.rows).then(resolve);
  return query;
};

holder.db = {
  select: () => builder('select'),
  insert: () => builder('insert'),
  update: () => builder('update'),
  delete: () => builder('delete'),
};
vi.mock('@/lib/db', () => ({ getDb: () => holder.db }));
vi.mock('@/lib/ingredients/ingredient-dictionary', () => ({
  getIngredientMatcher: () => Promise.resolve(holder.matcher),
}));

const {
  createStorageItem,
  deleteStorageItem,
  listStorageItems,
  updateStorageItem,
} = await import('./storage-store');

const USER = 'user-1';
const ITEM = '0b9f5d7e-2d3a-4c36-9b1e-6f4a8c1d2e3f';
const PICKED = '7c1f2a3b-4d5e-4f60-8a71-92b3c4d5e6f7';
const input = {
  location: 'fridge' as const,
  name: 'Milk',
  quantity: 1,
  unit: 'l' as const,
  expiresOn: null,
  ingredientId: null,
};

const calls = (method: string): Call[] =>
  holder.calls.filter(call => call.method === method);

beforeEach(() => {
  holder.calls.length = 0;
  holder.rows = [{ id: 'new-id' }];
  holder.matcher = null;
});

describe('listStorageItems', () => {
  it('reads one place of the user, the earliest expiry first', async () => {
    await listStorageItems(USER, 'pantry');

    expect(calls('select.from')).toHaveLength(1);
    expect(calls('select.where')).toHaveLength(1);
    expect(calls('select.orderBy')).toHaveLength(1);
  });
});

describe('createStorageItem', () => {
  it('links the item to the ingredient the user picked', async () => {
    await createStorageItem(USER, { ...input, ingredientId: PICKED }, 'en');

    expect(calls('insert.values')[0].args[0]).toMatchObject({
      userId: USER,
      ingredientId: PICKED,
      name: 'Milk',
    });
  });

  it('links an item typed by name to the dictionary match', async () => {
    holder.matcher = { match: () => 'matched-id' };

    await createStorageItem(USER, input, 'en');

    expect(calls('insert.values')[0].args[0]).toMatchObject({
      ingredientId: 'matched-id',
    });
  });

  it('saves an item with no match unlinked', async () => {
    holder.matcher = { match: () => null };

    await createStorageItem(USER, input, 'en');

    expect(calls('insert.values')[0].args[0]).toMatchObject({
      ingredientId: null,
    });
  });

  it('returns the new id', async () => {
    holder.rows = [{ id: 'new-id' }];

    await expect(createStorageItem(USER, input, 'en')).resolves.toBe('new-id');
  });
});

describe('updateStorageItem', () => {
  it('reports a missing or foreign item as not found', async () => {
    holder.rows = [];

    await expect(updateStorageItem(USER, ITEM, input, 'en')).resolves.toBe(
      false
    );
  });

  it('does not touch the database for a malformed id', async () => {
    await expect(
      updateStorageItem(USER, 'not-an-id', input, 'en')
    ).resolves.toBe(false);
    expect(calls('update.set')).toHaveLength(0);
  });

  it('updates the item and reports success', async () => {
    holder.rows = [{ id: ITEM }];

    await expect(updateStorageItem(USER, ITEM, input, 'en')).resolves.toBe(
      true
    );
    expect(calls('update.set')[0].args[0]).toMatchObject({ name: 'Milk' });
  });
});

describe('deleteStorageItem', () => {
  it('reports a missing or foreign item as not found', async () => {
    holder.rows = [];
    await expect(deleteStorageItem(USER, ITEM)).resolves.toBe(false);
  });

  it('deletes the item and reports success', async () => {
    holder.rows = [{ id: ITEM }];

    await expect(deleteStorageItem(USER, ITEM)).resolves.toBe(true);
    expect(calls('delete.where')).toHaveLength(1);
  });
});

describe('ownership in the queries', () => {
  /** The parameters of a WHERE clause, as the database receives them. */
  const parametersOf = (where: unknown): unknown[] =>
    new PgDialect().sqlToQuery(where as Parameters<PgDialect['sqlToQuery']>[0])
      .params;

  it('updates only the item of the signed-in user', async () => {
    holder.rows = [{ id: ITEM }];
    await updateStorageItem(USER, ITEM, input, 'en');

    expect(parametersOf(calls('update.where')[0].args[0])).toEqual([
      ITEM,
      USER,
    ]);
  });

  it('deletes only the item of the signed-in user', async () => {
    holder.rows = [{ id: ITEM }];
    await deleteStorageItem(USER, ITEM);

    expect(parametersOf(calls('delete.where')[0].args[0])).toEqual([
      ITEM,
      USER,
    ]);
  });
});
