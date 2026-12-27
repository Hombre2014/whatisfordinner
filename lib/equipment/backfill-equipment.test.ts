// @vitest-environment node
import type { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const holder = vi.hoisted(() => ({
  rows: [] as unknown[],
  set: vi.fn(),
  where: vi.fn(),
  /** What the update returns: no row when the recipe changed meanwhile. */
  written: [] as unknown[],
}));
vi.mock('@/lib/db', () => ({
  getDb: () => ({
    select: () => ({
      from: () => ({ where: () => Promise.resolve(holder.rows) }),
    }),
    update: () => ({
      set: (values: unknown) => {
        holder.set(values);
        return {
          where: (condition: unknown) => {
            holder.where(condition);
            return { returning: () => Promise.resolve(holder.written) };
          },
        };
      },
    }),
  }),
}));

const { backfillEquipment } = await import('./backfill-equipment');

const recipe = (step: string) => ({
  id: step,
  savedAt: '2026-12-27 10:00:00.123456+00',
  data: { recipeInstructions: [step] },
});

beforeEach(() => {
  holder.set.mockReset();
  holder.where.mockReset();
  holder.written = [{ id: 'written' }];
  holder.rows = [recipe('Bake for 10 minutes.'), recipe('Serve cold.')];
});

describe('backfillEquipment', () => {
  it('writes the column and the JSON-LD of recipes that need equipment', async () => {
    await expect(backfillEquipment()).resolves.toEqual({
      checked: 2,
      updated: 1,
    });
    expect(holder.set).toHaveBeenCalledWith({
      equipment: ['oven'],
      data: {
        recipeInstructions: ['Bake for 10 minutes.'],
        tool: ['oven'],
      },
    });
  });

  it('writes only a recipe that is still as it was read', async () => {
    await backfillEquipment();

    const { sql, params } = new PgDialect().sqlToQuery(
      holder.where.mock.calls[0][0] as SQL
    );
    expect(sql).toContain('cardinality("recipes"."equipment") = 0');
    expect(sql).toContain('"recipes"."data" =');
    // A save that leaves the data as it was still moves `updated_at`.
    expect(sql).toContain('"recipes"."updated_at"::text =');
    expect(params).toEqual([
      'Bake for 10 minutes.',
      JSON.stringify({ recipeInstructions: ['Bake for 10 minutes.'] }),
      '2026-12-27 10:00:00.123456+00',
    ]);
  });

  it('does not count a recipe saved in the meantime', async () => {
    holder.written = [];

    await expect(backfillEquipment()).resolves.toEqual({
      checked: 2,
      updated: 0,
    });
  });

  it('writes nothing on a dry run', async () => {
    await expect(backfillEquipment({ dryRun: true })).resolves.toEqual({
      checked: 2,
      updated: 1,
    });
    expect(holder.set).not.toHaveBeenCalled();
  });
});
