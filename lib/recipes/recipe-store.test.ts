import { PgDialect } from 'drizzle-orm/pg-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeRecipeInput } from '@/__tests__/recipe-fixtures';

type Query = Promise<unknown[]> & {
  from: () => Query;
  where: (condition: unknown) => Query;
  groupBy: (...columns: unknown[]) => Query;
  orderBy: (...columns: unknown[]) => Query;
  limit: (count: number) => Query;
  offset: (count: number) => Query;
  for: (strength: string) => Query;
  returning: (columns: unknown) => Query;
};

const holder = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock('@/lib/db', () => ({ getDb: () => holder.db }));

const dictionary = vi.hoisted(() => ({
  getIngredientMatcher: vi.fn(),
}));
vi.mock('@/lib/ingredients/ingredient-dictionary', () => dictionary);

const { recipeIngredients, recipes } = await import('@/lib/db/schema');
const {
  RECIPE_PAGE_SIZE,
  createRecipe,
  deleteRecipe,
  findRecipeBySourceUrl,
  getRecipe,
  listCuisines,
  listRecipes,
  ownsRecipe,
  setRecipeFavorite,
  updateRecipe,
  userHasImage,
} = await import('./recipe-store');
const { MAX_PAGE } = await import('./recipe-page');
const { NO_FILTERS } = await import('./recipe-filters');

/** A query builder that ends in `rows` whichever way it is finished. */
const makeQuery = (rows: unknown[]): Query => {
  const query = Promise.resolve(rows) as Query;
  query.from = () => query;
  query.where = vi.fn(() => query);
  query.groupBy = vi.fn(() => query);
  query.orderBy = vi.fn(() => query);
  query.limit = vi.fn(() => query);
  query.offset = vi.fn(() => query);
  query.for = vi.fn(() => query);
  query.returning = vi.fn(() => query);
  return query;
};

const inserts: { table: unknown; values: unknown }[] = [];
/** The SQL text and parameters of a condition, to check what it asks for. */
const render = (condition: unknown) =>
  new PgDialect().sqlToQuery(
    condition as Parameters<PgDialect['sqlToQuery']>[0]
  );

const fake = {
  select: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  insert: vi.fn((table: unknown) => ({
    values: (values: unknown) => {
      inserts.push({ table, values });
      return { returning: async () => [{ id: 'recipe-1' }] };
    },
  })),
  transaction: async <T>(run: (tx: unknown) => Promise<T>) => run(fake),
};
holder.db = fake;

const input = makeRecipeInput({ steps: ['Chop.', 'Simmer.'] });

const match = vi.fn((name: string) =>
  name === 'tomatoes' ? 'tomato-id' : null
);

describe('recipe-store', () => {
  beforeEach(() => {
    dictionary.getIngredientMatcher.mockReset();
    dictionary.getIngredientMatcher.mockResolvedValue({ match });
    match.mockClear();
    inserts.length = 0;
    fake.select.mockReset();
    fake.update.mockReset();
    fake.delete.mockReset();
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
        cuisine: null,
        diets: [],
        prepMinutes: 10,
        cookMinutes: 20,
        totalMinutes: 30,
        data: { '@type': 'Recipe', name: 'Tomato soup' },
      });
    });

    it('stores no comparable link for a recipe without a source', async () => {
      await createRecipe('user-1', input);

      expect(inserts[0].values).toMatchObject({ sourceUrl: null });
    });

    it('stores the source link in its comparable form', async () => {
      await createRecipe(
        'user-1',
        makeRecipeInput({
          sourceUrl: 'http://Example.com/soup/?utm_source=mail#top',
        })
      );

      expect(inserts[0].values).toMatchObject({
        sourceUrl: 'https://example.com/soup',
        data: { isBasedOn: 'http://Example.com/soup/?utm_source=mail#top' },
      });
    });

    it('stores the ingredient lines in order, in the same transaction', async () => {
      await createRecipe('user-1', input);

      const [, ingredients] = inserts;
      expect(ingredients.table).toBe(recipeIngredients);
      expect(ingredients.values).toEqual([
        {
          recipeId: 'recipe-1',
          position: 0,
          originalText: '4 tomatoes',
          quantity: 4,
          quantityMax: null,
          unit: null,
          name: 'tomatoes',
          note: null,
          optional: false,
          ingredientId: 'tomato-id',
        },
        {
          recipeId: 'recipe-1',
          position: 1,
          originalText: '1 onion',
          quantity: 1,
          quantityMax: null,
          unit: null,
          name: 'onion',
          note: null,
          optional: false,
          ingredientId: null,
        },
      ]);
    });

    it('looks the names up in the recipe language', async () => {
      await createRecipe('user-1', { ...input, language: 'bg' });

      expect(match).toHaveBeenCalledWith('tomatoes', 'bg');
    });

    it('still saves the lines, unlinked, when the dictionary is missing', async () => {
      dictionary.getIngredientMatcher.mockResolvedValue(null);

      await createRecipe('user-1', input);

      expect(inserts[1].values).toMatchObject([
        { originalText: '4 tomatoes', name: 'tomatoes', ingredientId: null },
        { originalText: '1 onion', name: 'onion', ingredientId: null },
      ]);
    });

    it('stores the photo id and keeps the address in the JSON-LD', async () => {
      await createRecipe('user-1', input, {
        publicId: 'folder/abc',
        url: 'https://res.cloudinary.com/demo/image/upload/folder/abc',
      });

      expect(inserts[0].values).toMatchObject({
        imagePublicId: 'folder/abc',
        data: {
          image: 'https://res.cloudinary.com/demo/image/upload/folder/abc',
        },
      });
    });

    it('stores no photo when there is none', async () => {
      await createRecipe('user-1', input);

      expect(inserts[0].values).toMatchObject({ imagePublicId: null });
      expect(inserts[0].values).not.toHaveProperty('data.image');
    });

    it('writes the equipment to its column and to the JSON-LD', async () => {
      await createRecipe('user-1', { ...input, equipment: ['oven'] });

      expect(inserts[0].values).toMatchObject({
        equipment: ['oven'],
        data: { tool: ['oven'] },
      });
    });

    it('copies the cuisine and the diets to the columns the filters use', async () => {
      await createRecipe('user-1', {
        ...input,
        cuisine: 'Bulgarian',
        diets: ['VegetarianDiet', 'GlutenFreeDiet'],
      });

      expect(inserts[0].values).toMatchObject({
        cuisine: 'Bulgarian',
        diets: ['VegetarianDiet', 'GlutenFreeDiet'],
      });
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
    const makeRows = (count: number) =>
      Array.from({ length: count }, (_, index) => ({ id: `r${index}` }));

    it('returns the first page when there is nothing more', async () => {
      const rows = makeRows(2);
      const query = makeQuery(rows);
      fake.select.mockReturnValue(query);

      expect(await listRecipes('user-1')).toEqual({
        recipes: rows,
        hasNextPage: false,
      });
      expect(query.limit).toHaveBeenCalledWith(RECIPE_PAGE_SIZE + 1);
      expect(query.offset).toHaveBeenCalledWith(0);
    });

    it('is not a next page when the page is exactly full', async () => {
      fake.select.mockReturnValue(makeQuery(makeRows(RECIPE_PAGE_SIZE)));

      const result = await listRecipes('user-1');

      expect(result.recipes).toHaveLength(RECIPE_PAGE_SIZE);
      expect(result.hasNextPage).toBe(false);
    });

    it('drops the extra row and reports a next page', async () => {
      fake.select.mockReturnValue(makeQuery(makeRows(RECIPE_PAGE_SIZE + 1)));

      const result = await listRecipes('user-1');

      expect(result.recipes).toEqual(makeRows(RECIPE_PAGE_SIZE));
      expect(result.hasNextPage).toBe(true);
    });

    it('offers no next page after the last supported page', async () => {
      fake.select.mockReturnValue(makeQuery(makeRows(RECIPE_PAGE_SIZE + 1)));

      const last = await listRecipes('user-1', MAX_PAGE);
      const before = await listRecipes('user-1', MAX_PAGE - 1);

      expect(last.hasNextPage).toBe(false);
      expect(before.hasNextPage).toBe(true);
    });

    it('skips the recipes of the earlier pages', async () => {
      const query = makeQuery([]);
      fake.select.mockReturnValue(query);

      expect(await listRecipes('user-1', 3)).toEqual({
        recipes: [],
        hasNextPage: false,
      });
      expect(query.offset).toHaveBeenCalledWith(2 * RECIPE_PAGE_SIZE);
    });

    it('orders by time and then by id, so pages never overlap', async () => {
      const query = makeQuery([]);
      fake.select.mockReturnValue(query);

      await listRecipes('user-1');

      expect(query.orderBy).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything()
      );
    });
  });

  describe('listRecipes and favorites', () => {
    it('asks for every recipe of the user by default', async () => {
      const query = makeQuery([]);
      fake.select.mockReturnValue(query);

      await listRecipes('user-1');

      const { sql, params } = render(vi.mocked(query.where).mock.calls[0][0]);
      expect(sql).toContain('"user_id"');
      expect(sql).not.toContain('"is_favorite"');
      expect(params).toEqual(['user-1']);
    });

    /** The SQL and parameters of the conditions for these filters. */
    const whereFor = async (filters: Partial<typeof NO_FILTERS>) => {
      const query = makeQuery([]);
      fake.select.mockReturnValue(query);
      await listRecipes('user-1', 1, { ...NO_FILTERS, ...filters });
      return render(vi.mocked(query.where).mock.calls[0][0]);
    };

    it('can ask for the favorites only', async () => {
      const { sql, params } = await whereFor({ favoritesOnly: true });

      expect(sql).toContain('"user_id"');
      expect(sql).toContain('"is_favorite"');
      expect(params).toEqual(['user-1', true]);
    });

    it('matches every search word in the name or an ingredient line', async () => {
      const { sql, params } = await whereFor({ terms: ['soup', 'basil'] });

      expect(sql.match(/"name" ilike/g)).toHaveLength(2);
      expect(
        sql.match(/exists \(select 1 from "recipe_ingredients"/g)
      ).toHaveLength(2);
      expect(sql).toContain(
        '"recipe_ingredients"."recipe_id" = "recipes"."id"'
      );
      expect(sql).toContain('"original_text" ilike');
      expect(params).toEqual([
        'user-1',
        '%soup%',
        '%soup%',
        '%basil%',
        '%basil%',
      ]);
    });

    it('searches for the text of a word, not for its wildcards', async () => {
      // The word is 50%_off\ ; each of % _ \ gets a backslash in front.
      const { params } = await whereFor({ terms: ['50%_off\\'] });

      const pattern = '%50\\%\\_off\\\\%';
      expect(params).toEqual(['user-1', pattern, pattern]);
    });

    it('filters by the total time, leaving out recipes without one', async () => {
      const { sql, params } = await whereFor({ maxMinutes: 30 });

      expect(sql).toContain('"total_minutes" <=');
      expect(params).toEqual(['user-1', 30]);
    });

    it('filters by a diet the recipe carries', async () => {
      const { sql, params } = await whereFor({ diet: 'VeganDiet' });

      expect(sql).toContain('"diets" @>');
      expect(params).toEqual(['user-1', '{"VeganDiet"}']);
    });

    it('filters by equipment the recipe uses', async () => {
      const { sql, params } = await whereFor({ equipment: 'air-fryer' });

      expect(sql).toContain('"equipment" @>');
      expect(params).toEqual(['user-1', '{"air-fryer"}']);
    });

    it('filters by cuisine without regard to case', async () => {
      const { sql, params } = await whereFor({ cuisine: 'Italian' });

      expect(sql).toContain('lower("recipes"."cuisine") = lower(');
      expect(params).toEqual(['user-1', 'Italian']);
    });

    it('combines the search and the filters with the owner check', async () => {
      const { sql, params } = await whereFor({
        terms: ['soup'],
        maxMinutes: 60,
        diet: 'GlutenFreeDiet',
        cuisine: 'Bulgarian',
        favoritesOnly: true,
      });

      expect(sql).toContain('"user_id" =');
      expect(params).toEqual([
        'user-1',
        '%soup%',
        '%soup%',
        60,
        '{"GlutenFreeDiet"}',
        'Bulgarian',
        true,
      ]);
    });
  });

  describe('listCuisines', () => {
    it('lists the cuisines of the user, one per spelling ignoring case', async () => {
      const query = makeQuery([
        { cuisine: 'Bulgarian' },
        { cuisine: 'Italian' },
      ]);
      fake.select.mockReturnValue(query);

      expect(await listCuisines('user-1')).toEqual(['Bulgarian', 'Italian']);

      const { sql, params } = render(vi.mocked(query.where).mock.calls[0][0]);
      expect(sql).toContain('"user_id" =');
      expect(sql).toContain('"cuisine" is not null');
      expect(params).toEqual(['user-1']);
    });
  });

  describe('updateRecipe', () => {
    const id = '0b9f5d7e-2d3a-4c36-9b1e-6f4a8c1d2e3f';
    const edited = makeRecipeInput({
      name: 'Better soup',
      language: 'bg',
      ingredients: ['5 tomatoes', 'salt', 'basil'],
      steps: ['Cook.'],
      prepMinutes: 5,
      cookMinutes: null,
      cuisine: 'Italian',
      diets: ['VeganDiet'],
    });

    const arrange = (existing: unknown[]) => {
      const selectQuery = makeQuery(existing);
      const set = vi.fn(() => makeQuery([]));
      const deleteQuery = makeQuery([]);
      fake.select.mockReturnValue(selectQuery);
      fake.update.mockReturnValue({ set });
      fake.delete.mockReturnValue(deleteQuery);
      return { selectQuery, set, deleteQuery };
    };

    it('keeps the comparable source link in step with the edit', async () => {
      const { set } = arrange([{ data: {} }]);

      await updateRecipe(
        'user-1',
        id,
        makeRecipeInput({ sourceUrl: 'https://example.com/a/' })
      );
      await updateRecipe('user-1', id, makeRecipeInput({ sourceUrl: '' }));

      expect(set).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ sourceUrl: 'https://example.com/a' })
      );
      expect(set).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ sourceUrl: null })
      );
    });

    it('keeps the link of a line whose text did not change', async () => {
      arrange([{ data: {} }]);
      fake.select
        .mockReturnValueOnce(makeQuery([{ data: {} }]))
        .mockReturnValueOnce(
          makeQuery([
            { originalText: 'basil', ingredientId: 'linked-by-hand' },
            { originalText: 'salt', ingredientId: null },
            { originalText: '4 tomatoes', ingredientId: 'old-line' },
          ])
        );

      await updateRecipe('user-1', id, edited);

      expect(inserts[0].values).toMatchObject([
        { originalText: '5 tomatoes', ingredientId: 'tomato-id' },
        { originalText: 'salt', ingredientId: null },
        { originalText: 'basil', ingredientId: 'linked-by-hand' },
      ]);
    });

    it('keeps a separate link for each line with the same text', async () => {
      arrange([{ data: {} }]);
      fake.select
        .mockReturnValueOnce(makeQuery([{ data: {} }]))
        .mockReturnValueOnce(
          makeQuery([
            { originalText: 'basil', ingredientId: 'first' },
            { originalText: 'basil', ingredientId: null },
            { originalText: 'basil', ingredientId: 'third' },
          ])
        );

      await updateRecipe(
        'user-1',
        id,
        makeRecipeInput({ ingredients: ['basil', 'basil', 'basil', 'basil'] })
      );

      expect(inserts[0].values).toMatchObject([
        { ingredientId: 'first' },
        { ingredientId: null },
        { ingredientId: 'third' },
        { ingredientId: null },
      ]);
    });

    it('replaces the row, the JSON-LD and the ingredient lines', async () => {
      const { set, deleteQuery } = arrange([{ data: {} }]);

      expect(await updateRecipe('user-1', id, edited)).toEqual({
        replacedImageId: null,
      });

      expect(fake.update).toHaveBeenCalledWith(recipes);
      expect(set).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Better soup',
          language: 'bg',
          prepMinutes: 5,
          cookMinutes: null,
          totalMinutes: 5,
          cuisine: 'Italian',
          diets: ['VeganDiet'],
          updatedAt: expect.any(Date),
          data: expect.objectContaining({ name: 'Better soup' }),
        })
      );
      expect(fake.delete).toHaveBeenCalledWith(recipeIngredients);
      expect(deleteQuery.where).toHaveBeenCalledTimes(1);
      expect(inserts).toEqual([
        {
          table: recipeIngredients,
          values: [
            expect.objectContaining({
              recipeId: id,
              position: 0,
              originalText: '5 tomatoes',
              quantity: 5,
              name: 'tomatoes',
              ingredientId: 'tomato-id',
            }),
            expect.objectContaining({
              position: 1,
              originalText: 'salt',
              quantity: null,
              name: 'salt',
              ingredientId: null,
            }),
            expect.objectContaining({ position: 2, originalText: 'basil' }),
          ],
        },
      ]);
    });

    it('keeps JSON-LD the form does not manage and drops what was cleared', async () => {
      const { set } = arrange([
        {
          data: {
            image: 'https://example.com/soup.jpg',
            author: { '@type': 'Person', name: 'Gran' },
            description: 'Old description',
          },
        },
      ]);

      await updateRecipe('user-1', id, edited);

      const [{ data }] = set.mock.calls[0] as unknown as [
        { data: Record<string, unknown> },
      ];
      expect(data.image).toBe('https://example.com/soup.jpg');
      expect(data.author).toEqual({ '@type': 'Person', name: 'Gran' });
      // `undefined` is left out when the JSON is stored.
      expect(JSON.parse(JSON.stringify(data))).not.toHaveProperty(
        'description'
      );
    });

    describe('photo', () => {
      const stored = {
        data: { image: 'https://old/address', author: 'Gran' },
        imagePublicId: 'old/photo',
      };
      const setOf = (set: ReturnType<typeof vi.fn>) =>
        set.mock.calls[0] as unknown as [
          { data: Record<string, unknown>; imagePublicId?: string | null },
        ];

      it('keeps the stored photo and reports nothing to delete', async () => {
        const { set } = arrange([stored]);

        expect(await updateRecipe('user-1', id, edited)).toEqual({
          replacedImageId: null,
        });

        const [row] = setOf(set);
        expect(row).not.toHaveProperty('imagePublicId');
        expect(row.data.image).toBe('https://old/address');
      });

      it('sets a new photo and returns the one it replaced', async () => {
        const { set } = arrange([stored]);

        expect(
          await updateRecipe('user-1', id, edited, {
            kind: 'set',
            publicId: 'new/photo',
            url: 'https://new/address',
          })
        ).toEqual({ replacedImageId: 'old/photo' });

        const [row] = setOf(set);
        expect(row.imagePublicId).toBe('new/photo');
        expect(row.data.image).toBe('https://new/address');
        expect(row.data.author).toBe('Gran');
      });

      it('removes the photo and returns it, dropping it from the JSON-LD', async () => {
        const { set } = arrange([stored]);

        expect(
          await updateRecipe('user-1', id, edited, { kind: 'remove' })
        ).toEqual({ replacedImageId: 'old/photo' });

        const [row] = setOf(set);
        expect(row.imagePublicId).toBeNull();
        expect(JSON.parse(JSON.stringify(row.data))).not.toHaveProperty(
          'image'
        );
      });

      it('has nothing to delete when the recipe had no photo', async () => {
        arrange([{ data: {}, imagePublicId: null }]);

        expect(
          await updateRecipe('user-1', id, edited, { kind: 'remove' })
        ).toEqual({ replacedImageId: null });
      });
    });

    describe('cuisine and diets: the columns and the JSON-LD agree', () => {
      const stored = {
        recipeCuisine: 'Italian',
        suitableForDiet: ['https://schema.org/VeganDiet'],
      };

      /** What the row holds after the update: the columns and the JSON. */
      const saved = async (changes: Partial<typeof edited>) => {
        const { set } = arrange([{ data: stored }]);
        await updateRecipe('user-1', id, { ...edited, ...changes });
        const [row] = set.mock.calls[0] as unknown as [
          { cuisine: string | null; diets: string[]; data: unknown },
        ];
        return {
          cuisine: row.cuisine,
          diets: row.diets,
          // What the database stores: `undefined` is left out of the JSON.
          data: JSON.parse(JSON.stringify(row.data)) as Record<string, unknown>,
        };
      };

      it('drops both properties when the edit clears them', async () => {
        const row = await saved({ cuisine: '', diets: [] });

        expect(row.cuisine).toBeNull();
        expect(row.diets).toEqual([]);
        expect(row.data).not.toHaveProperty('recipeCuisine');
        expect(row.data).not.toHaveProperty('suitableForDiet');
      });

      it.each([
        { equipment: ['mixer' as const], tool: ['mixer'] },
        { equipment: [], tool: undefined },
      ])(
        'replaces a stored oven with $equipment in both places',
        async ({ equipment, tool }) => {
          const { set } = arrange([{ data: { ...stored, tool: ['oven'] } }]);
          await updateRecipe('user-1', id, { ...edited, equipment });

          const [row] = set.mock.calls[0] as unknown as [
            { equipment: string[]; data: unknown },
          ];
          expect(row.equipment).toEqual(equipment);
          // What the database stores: `undefined` is left out of the JSON.
          expect(JSON.parse(JSON.stringify(row.data)).tool).toEqual(tool);
        }
      );

      it('replaces both properties when the edit gives new values', async () => {
        const row = await saved({
          cuisine: 'Bulgarian',
          diets: ['GlutenFreeDiet', 'HalalDiet'],
        });

        expect(row.cuisine).toBe('Bulgarian');
        expect(row.diets).toEqual(['GlutenFreeDiet', 'HalalDiet']);
        expect(row.data.recipeCuisine).toBe('Bulgarian');
        expect(row.data.suitableForDiet).toEqual([
          'https://schema.org/GlutenFreeDiet',
          'https://schema.org/HalalDiet',
        ]);
      });
    });

    it('reads the row under a lock, scoped by recipe and owner', async () => {
      const { selectQuery, set } = arrange([{ data: {} }]);

      await updateRecipe('user-1', id, edited);

      expect(selectQuery.for).toHaveBeenCalledWith('update');
      const { sql, params } = render(
        vi.mocked(selectQuery.where).mock.calls[0][0]
      );
      expect(sql).toContain('"id"');
      expect(sql).toContain('"user_id"');
      expect(params).toEqual([id, 'user-1']);
      expect(set).toHaveBeenCalledTimes(1);
    });

    it('changes nothing when the user has no such recipe', async () => {
      const { set } = arrange([]);

      expect(await updateRecipe('user-1', id, edited)).toBeNull();

      expect(set).not.toHaveBeenCalled();
      expect(fake.delete).not.toHaveBeenCalled();
      expect(inserts).toEqual([]);
    });

    it.each(['abc', '', "' or 1=1 --"])(
      'rejects the id %j without asking the database',
      async badId => {
        expect(await updateRecipe('user-1', badId, edited)).toBeNull();
        expect(fake.select).not.toHaveBeenCalled();
      }
    );
  });

  describe('ownsRecipe', () => {
    const id = '0b9f5d7e-2d3a-4c36-9b1e-6f4a8c1d2e3f';

    it('is true for a recipe of the user, asked by id and owner', async () => {
      const query = makeQuery([{ id }]);
      fake.select.mockReturnValueOnce(query);

      expect(await ownsRecipe('user-1', id)).toBe(true);

      const { sql, params } = render(vi.mocked(query.where).mock.calls[0][0]);
      expect(sql).toContain('"user_id"');
      expect(params).toEqual([id, 'user-1']);
    });

    it('is false when the user has no such recipe', async () => {
      fake.select.mockReturnValueOnce(makeQuery([]));

      expect(await ownsRecipe('user-1', id)).toBe(false);
    });

    it.each(['abc', ''])(
      'rejects the id %j without asking the database',
      async badId => {
        expect(await ownsRecipe('user-1', badId)).toBe(false);
        expect(fake.select).not.toHaveBeenCalled();
      }
    );
  });

  describe('findRecipeBySourceUrl', () => {
    it('finds the recipe of the user by the comparable form of the link', async () => {
      const query = makeQuery([{ id: 'r1' }]);
      fake.select.mockReturnValueOnce(query);

      expect(
        await findRecipeBySourceUrl(
          'user-1',
          'http://Example.com/soup/?utm_source=x#top'
        )
      ).toBe('r1');

      const { sql, params } = render(vi.mocked(query.where).mock.calls[0][0]);
      expect(sql).toContain('"user_id"');
      expect(sql).toContain('"source_url"');
      expect(params).toEqual(['user-1', 'https://example.com/soup']);
    });

    it('is null when the user has no recipe from that page', async () => {
      fake.select.mockReturnValueOnce(makeQuery([]));

      expect(
        await findRecipeBySourceUrl('user-1', 'https://example.com/x')
      ).toBeNull();
    });

    it.each(['', 'not a link', 'ftp://example.com/x'])(
      'does not ask the database about %j',
      async link => {
        expect(await findRecipeBySourceUrl('user-1', link)).toBeNull();
        expect(fake.select).not.toHaveBeenCalled();
      }
    );
  });

  describe('userHasImage', () => {
    it('is true when a recipe of the user has the photo', async () => {
      const query = makeQuery([{ id: 'r1' }]);
      fake.select.mockReturnValueOnce(query);

      expect(await userHasImage('user-1', 'folder/abc')).toBe(true);

      const { sql, params } = render(vi.mocked(query.where).mock.calls[0][0]);
      expect(sql).toContain('"user_id"');
      expect(sql).toContain('"image_public_id"');
      expect(params).toEqual(['user-1', 'folder/abc']);
    });

    it('is false when no recipe of the user has it', async () => {
      fake.select.mockReturnValueOnce(makeQuery([]));

      expect(await userHasImage('user-1', 'folder/abc')).toBe(false);
    });
  });

  describe('deleteRecipe', () => {
    const id = '0b9f5d7e-2d3a-4c36-9b1e-6f4a8c1d2e3f';

    it('deletes the recipe of the user and returns its photo id', async () => {
      const query = makeQuery([{ imagePublicId: 'photo/id' }]);
      fake.delete.mockReturnValue(query);

      expect(await deleteRecipe('user-1', id)).toEqual({
        imagePublicId: 'photo/id',
      });

      expect(fake.delete).toHaveBeenCalledWith(recipes);
      const { sql, params } = render(vi.mocked(query.where).mock.calls[0][0]);
      expect(sql).toContain('"user_id"');
      expect(params).toEqual([id, 'user-1']);
    });

    it('returns no photo id for a recipe without a photo', async () => {
      fake.delete.mockReturnValue(makeQuery([{ imagePublicId: null }]));

      expect(await deleteRecipe('user-1', id)).toEqual({ imagePublicId: null });
    });

    it('says null when there was nothing to delete', async () => {
      fake.delete.mockReturnValue(makeQuery([]));

      expect(await deleteRecipe('user-1', id)).toBeNull();
    });

    it.each(['abc', ''])(
      'rejects the id %j without asking the database',
      async badId => {
        expect(await deleteRecipe('user-1', badId)).toBeNull();
        expect(fake.delete).not.toHaveBeenCalled();
      }
    );
  });

  describe('setRecipeFavorite', () => {
    const id = '0b9f5d7e-2d3a-4c36-9b1e-6f4a8c1d2e3f';

    it.each([true, false])('sets the favorite mark to %s', async value => {
      const query = makeQuery([{ id }]);
      const set = vi.fn(() => query);
      fake.update.mockReturnValue({ set });

      expect(await setRecipeFavorite('user-1', id, value)).toBe(true);

      // Only the mark changes: a favorite is not an edit of the recipe.
      expect(set).toHaveBeenCalledWith({ isFavorite: value });
      const { params } = render(vi.mocked(query.where).mock.calls[0][0]);
      expect(params).toEqual([id, 'user-1']);
    });

    it('says false when the user has no such recipe', async () => {
      fake.update.mockReturnValue({ set: () => makeQuery([]) });

      expect(await setRecipeFavorite('user-1', id, true)).toBe(false);
    });

    it.each(['abc', ''])(
      'rejects the id %j without asking the database',
      async badId => {
        expect(await setRecipeFavorite('user-1', badId, true)).toBe(false);
        expect(fake.update).not.toHaveBeenCalled();
      }
    );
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
