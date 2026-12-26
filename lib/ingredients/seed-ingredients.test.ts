// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ingredientNames, ingredients } from '@/lib/db/schema';

const holder = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock('@/lib/db', () => ({ getDb: () => holder.db }));

const { seedIngredients } = await import('./seed-ingredients');

const updates: { key: string; set: Record<string, unknown> }[] = [];

const inserted: { table: unknown; values: { [key: string]: unknown }[] }[] = [];
let existingNames = 0;

holder.db = {
  insert: (table: unknown) => ({
    values: (values: { [key: string]: unknown }[]) => {
      inserted.push({ table, values });
      return {
        onConflictDoNothing: () => ({
          // Pretend the first `existingNames` rows were already there.
          returning: () =>
            Promise.resolve(
              values
                .slice(table === ingredientNames ? existingNames : 0)
                .map((_, id) => ({ id }))
            ),
        }),
      };
    },
  }),
  update: () => ({
    set: (set: Record<string, unknown>) => ({
      where: () => {
        updates.push({ key: '?', set });
        return Promise.resolve();
      },
    }),
  }),
  select: () => ({
    from: () => ({
      where: () =>
        Promise.resolve([
          { id: 'id-a', key: 'a' },
          { id: 'id-b', key: 'b' },
        ]),
    }),
  }),
};

const data = [
  { key: 'a', en: ['Apple', 'apples'], bg: ['ябълка'] },
  { key: 'b', en: ['Banana!'], bg: ['банан'] },
];

describe('seedIngredients', () => {
  beforeEach(() => {
    inserted.length = 0;
    updates.length = 0;
    existingNames = 0;
  });

  it('writes the ingredients, then their normalized names', async () => {
    const report = await seedIngredients(data);

    expect(inserted[0].table).toBe(ingredients);
    expect(inserted[0].values).toEqual([
      { key: 'a', category: 'other', isStaple: false },
      { key: 'b', category: 'other', isStaple: false },
    ]);
    expect(updates).toHaveLength(2);
    expect(inserted[1].table).toBe(ingredientNames);
    expect(inserted[1].values).toEqual([
      { ingredientId: 'id-a', locale: 'en', name: 'apple', source: 'seed' },
      { ingredientId: 'id-a', locale: 'en', name: 'apples', source: 'seed' },
      { ingredientId: 'id-a', locale: 'bg', name: 'ябълка', source: 'seed' },
      { ingredientId: 'id-b', locale: 'en', name: 'banana', source: 'seed' },
      { ingredientId: 'id-b', locale: 'bg', name: 'банан', source: 'seed' },
    ]);
    expect(report).toEqual({
      ingredients: 2,
      ingredientsAdded: 2,
      names: 5,
      namesAdded: 5,
    });
  });

  it('counts only what was new', async () => {
    existingNames = 2;
    const report = await seedIngredients(data);
    expect(report.namesAdded).toBe(3);
    expect(report.names).toBe(5);
  });

  it('writes the real starter list in batches', async () => {
    await seedIngredients();
    const nameBatches = inserted.filter(item => item.table === ingredientNames);
    for (const batch of nameBatches) {
      expect(batch.values.length).toBeLessThanOrEqual(500);
    }
    expect(nameBatches.length).toBeGreaterThan(1);
  });
});
