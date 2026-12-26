// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Call = { method: string; args: unknown[] };

const holder = vi.hoisted(() => ({
  db: undefined as unknown,
  calls: [] as Call[],
  // Rows for each select, in the order the code makes them.
  selects: [] as unknown[][],
}));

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
    'innerJoin',
    'where',
    'orderBy',
    'limit',
    'set',
    'values',
    'onConflictDoNothing',
  ]) {
    query[name] = record(name);
  }
  query.then = (resolve: (rows: unknown[]) => unknown) =>
    Promise.resolve(holder.selects.shift() ?? []).then(resolve);
  return query;
};

holder.db = {
  select: () => builder('select'),
  insert: () => builder('insert'),
  update: () => builder('update'),
};
vi.mock('@/lib/db', () => ({ getDb: () => holder.db }));

const { correctLine, listUnlinkedLines } = await import('./corrections');

const USER = 'user-1';
const RECIPE = '0b9f5d7e-2d3a-4c36-9b1e-6f4a8c1d2e3f';
const INGREDIENT = '7c1f2a3b-4d5e-4f60-8a71-92b3c4d5e6f7';

const calls = (method: string): Call[] =>
  holder.calls.filter(call => call.method === method);

beforeEach(() => {
  holder.calls.length = 0;
  holder.selects = [];
});

describe('listUnlinkedLines', () => {
  it('returns the line and its recipe, with an empty name as text', async () => {
    holder.selects = [
      [
        {
          recipeId: RECIPE,
          recipeName: 'Soup',
          position: 1,
          originalText: '2 onions',
          name: null,
          language: 'en',
        },
      ],
    ];

    await expect(listUnlinkedLines(USER)).resolves.toEqual([
      {
        recipeId: RECIPE,
        recipeName: 'Soup',
        position: 1,
        originalText: '2 onions',
        name: '',
        language: 'en',
      },
    ]);
  });
});

describe('correctLine', () => {
  it('refuses a line of another user, and changes nothing', async () => {
    holder.selects = [[]];

    await expect(correctLine(USER, RECIPE, 1, INGREDIENT, true)).resolves.toBe(
      false
    );
    expect(calls('update.set')).toHaveLength(0);
  });

  it('refuses a line that does not exist', async () => {
    holder.selects = [[{ language: 'en' }], []];

    await expect(correctLine(USER, RECIPE, 9, INGREDIENT, true)).resolves.toBe(
      false
    );
    expect(calls('update.set')).toHaveLength(0);
  });

  it('links the line and teaches the name as a user spelling', async () => {
    holder.selects = [[{ language: 'bg' }], [{ name: 'Пилешки гърди' }]];

    await expect(correctLine(USER, RECIPE, 1, INGREDIENT, true)).resolves.toBe(
      true
    );
    expect(calls('update.set')[0].args[0]).toEqual({
      ingredientId: INGREDIENT,
    });
    expect(calls('insert.values')[0].args[0]).toEqual({
      ingredientId: INGREDIENT,
      locale: 'bg',
      name: 'пилешки гърди',
      source: 'user',
    });
  });

  it('links without teaching when the user does not ask', async () => {
    holder.selects = [[{ language: 'en' }], [{ name: 'onion' }]];

    await correctLine(USER, RECIPE, 1, INGREDIENT, false);

    expect(calls('update.set')).toHaveLength(1);
    expect(calls('insert.values')).toHaveLength(0);
  });

  it('does not teach an empty spelling', async () => {
    holder.selects = [[{ language: 'en' }], [{ name: '  !! ' }]];

    await correctLine(USER, RECIPE, 1, INGREDIENT, true);

    expect(calls('insert.values')).toHaveLength(0);
  });

  it('refuses a malformed id before any query', async () => {
    await expect(correctLine(USER, 'nope', 1, INGREDIENT, true)).resolves.toBe(
      false
    );
    expect(calls('select.from')).toHaveLength(0);
  });
});

describe('countUnlinkedLines', () => {
  it('counts the user’s unlinked lines', async () => {
    const { countUnlinkedLines } = await import('./corrections');
    holder.selects = [[{ count: 7 }]];

    await expect(countUnlinkedLines(USER)).resolves.toBe(7);
  });

  it('is zero when there is nothing to check', async () => {
    const { countUnlinkedLines } = await import('./corrections');
    holder.selects = [[]];

    await expect(countUnlinkedLines(USER)).resolves.toBe(0);
  });
});
