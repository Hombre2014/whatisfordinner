// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const holder = vi.hoisted(() => ({ rows: [] as unknown[], set: vi.fn() }));
vi.mock('@/lib/db', () => ({
  getDb: () => ({
    select: () => ({
      from: () => ({ where: () => Promise.resolve(holder.rows) }),
    }),
    update: () => ({
      set: (values: unknown) => {
        holder.set(values);
        return { where: () => Promise.resolve() };
      },
    }),
  }),
}));

const { backfillEquipment } = await import('./backfill-equipment');

const recipe = (step: string) => ({
  id: step,
  data: { recipeInstructions: [step] },
});

beforeEach(() => {
  holder.set.mockReset();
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

  it('writes nothing on a dry run', async () => {
    await expect(backfillEquipment({ dryRun: true })).resolves.toEqual({
      checked: 2,
      updated: 1,
    });
    expect(holder.set).not.toHaveBeenCalled();
  });
});
