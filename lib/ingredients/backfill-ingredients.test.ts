// @vitest-environment node
import { PgDialect } from 'drizzle-orm/pg-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const holder = vi.hoisted(() => ({
  db: undefined as unknown,
  getIngredientMatcher: vi.fn(),
}));
vi.mock('@/lib/db', () => ({ getDb: () => holder.db }));
vi.mock('./ingredient-dictionary', () => ({
  getIngredientMatcher: holder.getIngredientMatcher,
}));

const { backfillIngredients, isDryRun } =
  await import('./backfill-ingredients');

type Row = {
  recipeId: string;
  position: number;
  originalText: string;
  language: 'en' | 'bg';
};

let pages: Row[][] = [];
const updates: unknown[] = [];
const updateConditions: unknown[] = [];
const set = vi.fn((values: unknown) => {
  updates.push(values);
  return {
    where: (condition: unknown) => {
      updateConditions.push(condition);
      return Promise.resolve();
    },
  };
});

holder.db = {
  select: () => {
    const query = {
      from: () => query,
      innerJoin: () => query,
      where: () => query,
      orderBy: () => query,
      limit: () => Promise.resolve(pages.shift() ?? []),
    };
    return query;
  },
  update: () => ({ set }),
};

const row = (position: number, originalText: string, language = 'en'): Row => ({
  recipeId: 'r1',
  position,
  originalText,
  language: language as 'en' | 'bg',
});

describe('backfillIngredients', () => {
  beforeEach(() => {
    updates.length = 0;
    updateConditions.length = 0;
    set.mockClear();
    holder.getIngredientMatcher.mockReset();
    holder.getIngredientMatcher.mockResolvedValue({
      match: (name: string) => (name === 'flour' ? 'flour-id' : null),
    });
    pages = [[row(0, '2 cups flour'), row(1, 'a bit of magic')], []];
  });

  it('reads the lines that have no name yet and writes their columns', async () => {
    const report = await backfillIngredients();

    expect(report).toEqual({
      read: 2,
      linked: 1,
      withQuantity: 1,
      dryRun: false,
    });
    expect(updates).toEqual([
      expect.objectContaining({
        quantity: 2,
        unit: 'cup',
        name: 'flour',
        ingredientId: 'flour-id',
      }),
      expect.objectContaining({ quantity: null, ingredientId: null }),
    ]);
  });

  it('only writes a line that is still unread (a recipe saved meanwhile wins)', async () => {
    await backfillIngredients();

    const { sql, params } = new PgDialect().sqlToQuery(
      updateConditions[0] as Parameters<PgDialect['sqlToQuery']>[0]
    );
    // Without this, a line replaced by `updateRecipe` between the select and
    // the update would get the parsed columns of the old text.
    expect(sql).toContain('"name" is null');
    expect(sql).toContain('"position" = $');
    expect(params).toEqual(['r1', 0]);
  });

  it('only counts in a dry run', async () => {
    const report = await backfillIngredients({ dryRun: true });

    expect(report.dryRun).toBe(true);
    expect(report.read).toBe(2);
    expect(set).not.toHaveBeenCalled();
  });

  it('goes on to the next page', async () => {
    pages = [[row(0, '1 egg')], [row(1, '1 egg')], []];
    const report = await backfillIngredients();
    expect(report.read).toBe(2);
  });

  it('refuses to run without the dictionary and writes nothing', async () => {
    holder.getIngredientMatcher.mockResolvedValue(null);

    await expect(backfillIngredients()).rejects.toThrow('dictionary');
    // A line written now would be marked read and never linked later.
    expect(set).not.toHaveBeenCalled();
  });

  it('does nothing when there is nothing to read', async () => {
    pages = [[]];
    expect(await backfillIngredients()).toMatchObject({ read: 0 });
  });
});

describe('isDryRun', () => {
  it.each([[['--dry']], [['--', '--dry']], [['--dry', '--other']]])(
    'is true for %j',
    argv => {
      expect(isDryRun(argv)).toBe(true);
    }
  );

  it.each([[[]], [['--']], [['dry']], [['--dryrun']]])(
    'is false for %j',
    argv => {
      expect(isDryRun(argv)).toBe(false);
    }
  );
});
