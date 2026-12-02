import { beforeEach, describe, expect, it, vi } from 'vitest';

type Query = Promise<unknown[]> & {
  from: () => Query;
  where: () => Query;
  orderBy: () => Query;
  limit: (count: number) => Query;
};

const holder = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock('@/lib/db', () => ({ getDb: () => holder.db }));

const { recipeIngredients, recipes } = await import('@/lib/db/schema');
const { RECIPE_LIST_LIMIT, createRecipe, getRecipe, listRecipes } =
  await import('./recipe-store');

/** A query builder that ends in `rows` whichever way it is finished. */
const makeQuery = (rows: unknown[]): Query => {
  const query = Promise.resolve(rows) as Query;
  query.from = () => query;
  query.where = () => query;
  query.orderBy = () => query;
  query.limit = vi.fn(() => query);
  return query;
};

const inserts: { table: unknown; values: unknown }[] = [];
const fake = {
  select: vi.fn(),
  insert: vi.fn((table: unknown) => ({
    values: (values: unknown) => {
      inserts.push({ table, values });
      return { returning: async () => [{ id: 'recipe-1' }] };
    },
  })),
  transaction: async <T>(run: (tx: unknown) => Promise<T>) => run(fake),
};
holder.db = fake;

const input = {
  name: 'Tomato soup',
  language: 'en' as const,
  ingredients: ['4 tomatoes', '1 onion'],
  steps: ['Chop.', 'Simmer.'],
  prepMinutes: 10,
  cookMinutes: 20,
  servings: 4,
};

describe('recipe-store', () => {
  beforeEach(() => {
    inserts.length = 0;
    fake.select.mockReset();
  });

  describe('createRecipe', () => {
    it('stores the recipe for the user and returns its id', async () => {
      expect(await createRecipe('user-1', input)).toBe('recipe-1');

      const [recipe] = inserts;
      expect(recipe.table).toBe(recipes);
      expect(recipe.values).toMatchObject({
        userId: 'user-1',
        name: 'Tomato soup',
        language: 'en',
        prepMinutes: 10,
        cookMinutes: 20,
        totalMinutes: 30,
        data: { '@type': 'Recipe', name: 'Tomato soup' },
      });
    });

    it('stores the ingredient lines in order, in the same transaction', async () => {
      await createRecipe('user-1', input);

      const [, ingredients] = inserts;
      expect(ingredients.table).toBe(recipeIngredients);
      expect(ingredients.values).toEqual([
        { recipeId: 'recipe-1', position: 0, originalText: '4 tomatoes' },
        { recipeId: 'recipe-1', position: 1, originalText: '1 onion' },
      ]);
    });

    it('stores no total time when neither time was given', async () => {
      await createRecipe('user-1', {
        ...input,
        prepMinutes: null,
        cookMinutes: null,
      });

      expect(inserts[0].values).toMatchObject({ totalMinutes: null });
    });
  });

  describe('listRecipes', () => {
    it('returns the rows, capped at the list limit', async () => {
      const rows = [{ id: 'a' }, { id: 'b' }];
      const query = makeQuery(rows);
      fake.select.mockReturnValue(query);

      expect(await listRecipes('user-1')).toEqual(rows);
      expect(query.limit).toHaveBeenCalledWith(RECIPE_LIST_LIMIT);
    });
  });

  describe('getRecipe', () => {
    const id = '0b9f5d7e-2d3a-4c36-9b1e-6f4a8c1d2e3f';

    it('returns the recipe with its ingredient lines', async () => {
      const recipe = { id, userId: 'user-1', name: 'Soup' };
      fake.select
        .mockReturnValueOnce(makeQuery([recipe]))
        .mockReturnValueOnce(
          makeQuery([{ originalText: '4 tomatoes' }, { originalText: 'salt' }])
        );

      expect(await getRecipe('user-1', id)).toEqual({
        recipe,
        ingredients: ['4 tomatoes', 'salt'],
      });
    });

    it('returns null when the user has no such recipe', async () => {
      fake.select.mockReturnValueOnce(makeQuery([]));

      expect(await getRecipe('user-1', id)).toBeNull();
      expect(fake.select).toHaveBeenCalledTimes(1);
    });

    it.each(['abc', '', '123', "' or 1=1 --"])(
      'rejects the id %j without asking the database',
      async badId => {
        expect(await getRecipe('user-1', badId)).toBeNull();
        expect(fake.select).not.toHaveBeenCalled();
      }
    );
  });
});
