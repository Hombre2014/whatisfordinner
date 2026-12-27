// @vitest-environment node
import { PgDialect } from 'drizzle-orm/pg-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const holder = vi.hoisted(() => ({
  db: undefined as unknown,
  calls: [] as { method: string; args: unknown[] }[],
  rows: [] as unknown[],
}));

const builder = (method: string) => {
  const query: Record<string, unknown> = {};
  for (const name of [
    'for',
    'from',
    'where',
    'orderBy',
    'values',
    'returning',
    'onConflictDoNothing',
  ]) {
    query[name] = (...args: unknown[]) => {
      holder.calls.push({ method: `${method}.${name}`, args });
      return query;
    };
  }
  query.then = (resolve: (rows: unknown[]) => unknown) =>
    Promise.resolve(holder.rows).then(resolve);
  return query;
};
const db = {
  select: () => builder('select'),
  insert: () => builder('insert'),
  delete: () => builder('delete'),
  transaction: (run: (tx: unknown) => unknown) => run(db),
};
holder.db = db;
vi.mock('@/lib/db', () => ({ getDb: () => holder.db }));

const {
  MAX_CUSTOM_EQUIPMENT,
  addCustomEquipment,
  listUserEquipment,
  removeCustomEquipment,
  setStandardEquipment,
} = await import('./user-equipment');

const calls = (method: string) =>
  holder.calls.filter(call => call.method === method);
const queryOf = (where: unknown) =>
  new PgDialect().sqlToQuery(where as Parameters<PgDialect['sqlToQuery']>[0]);
const parametersOf = (where: unknown) => queryOf(where).params;

beforeEach(() => {
  holder.calls.length = 0;
  holder.rows = [];
});

describe('listUserEquipment', () => {
  it('separates the standard items from the named ones', async () => {
    holder.rows = [
      { id: '1', key: 'grill', customName: null },
      { id: '2', key: null, customName: 'Wok' },
      { id: '3', key: 'oven', customName: null },
    ];

    await expect(listUserEquipment('user-1')).resolves.toEqual({
      keys: ['oven', 'grill'],
      custom: [{ id: '2', name: 'Wok' }],
    });
    expect(parametersOf(calls('select.where')[0].args[0])).toEqual(['user-1']);
  });
});

describe('setStandardEquipment', () => {
  it('replaces the standard items of this user only', async () => {
    await setStandardEquipment('user-1', ['oven']);

    const { sql, params } = queryOf(calls('delete.where')[0].args[0]);
    expect(params).toEqual(['user-1']);
    // The user's own items have no key, so this keeps them.
    expect(sql).toContain('"key" is not null');
    expect(calls('insert.values')[0].args[0]).toEqual([
      { userId: 'user-1', key: 'oven' },
    ]);
  });

  it('locks the user before replacing, so two saves cannot mix', async () => {
    await setStandardEquipment('user-1', ['oven']);

    expect(holder.calls.map(call => call.method)).toEqual([
      'select.from',
      'select.where',
      'select.for',
      'delete.where',
      'insert.values',
      'insert.onConflictDoNothing',
    ]);
    expect(calls('select.for')[0].args).toEqual(['no key update']);
  });

  it('only clears when nothing is ticked', async () => {
    await setStandardEquipment('user-1', []);

    expect(calls('insert.values')).toHaveLength(0);
  });
});

describe('addCustomEquipment', () => {
  it('adds a new name for the user', async () => {
    await expect(addCustomEquipment('user-1', 'Wok')).resolves.toBe('added');
    expect(calls('insert.values')[0].args[0]).toEqual({
      userId: 'user-1',
      customName: 'Wok',
    });
  });

  it('locks the user before reading the items, then adds', async () => {
    await addCustomEquipment('user-1', 'Wok');

    expect(holder.calls.map(call => call.method)).toEqual([
      'select.from',
      'select.where',
      'select.for',
      'select.from',
      'select.where',
      'select.orderBy',
      'insert.values',
      'insert.onConflictDoNothing',
    ]);
    expect(calls('select.for')[0].args).toEqual(['no key update']);
    expect(parametersOf(calls('select.where')[0].args[0])).toEqual(['user-1']);
  });

  it('does not add a name twice in another letter case', async () => {
    holder.rows = [{ id: '1', key: null, customName: 'Уок' }];

    await expect(addCustomEquipment('user-1', 'уок')).resolves.toBe('exists');
    expect(calls('insert.values')).toHaveLength(0);
  });

  it('stops at the most allowed', async () => {
    holder.rows = Array.from({ length: MAX_CUSTOM_EQUIPMENT }, (_, i) => ({
      id: String(i),
      key: null,
      customName: `item ${i}`,
    }));

    await expect(addCustomEquipment('user-1', 'Wok')).resolves.toBe('full');
  });
});

describe('removeCustomEquipment', () => {
  it('removes only an item of the signed-in user', async () => {
    holder.rows = [{ id: 'item' }];

    await expect(removeCustomEquipment('user-1', 'item')).resolves.toBe(true);
    expect(parametersOf(calls('delete.where')[0].args[0])).toEqual([
      'item',
      'user-1',
    ]);
  });

  it('reports a missing item', async () => {
    await expect(removeCustomEquipment('user-1', 'item')).resolves.toBe(false);
  });
});
