import type { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const holder = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock('@/lib/db', () => ({ getDb: () => holder.db }));

const { deletedUsers } = await import('@/lib/db/schema');
const {
  deleteUserByClerkId,
  findUserByClerkId,
  insertUserIfMissing,
  upsertUser,
} = await import('./user-store');

const row = {
  id: 'uuid-1',
  clerkUserId: 'user_1',
  email: 'ana@example.com',
  displayName: 'Ana',
  locale: 'en' as const,
  createdAt: new Date(0),
  updatedAt: new Date(0),
};

const values = {
  clerkUserId: 'user_1',
  email: 'ana@example.com',
  displayName: 'Ana',
  locale: 'bg' as const,
  clerkUpdatedAt: new Date(2_000),
};

/** A one-user fake of the parts of Drizzle the store uses. */
const state = {
  tombstone: false,
  user: false,
  /** What a webhook stored; returned when a row already exists. */
  stored: undefined as typeof row | undefined,
  /** The incoming snapshot is not newer than the stored one. */
  stale: false,
  setWhere: undefined as unknown,
  steps: [] as string[],
  insertedValues: undefined as unknown,
  conflictSet: undefined as Record<string, unknown> | undefined,
};

const fake = {
  execute: vi.fn(async () => {
    state.steps.push('lock');
  }),
  select: vi.fn(() => ({
    from: (table: unknown) => ({
      where: () => ({
        limit: async () => {
          if (table === deletedUsers) {
            return state.tombstone ? [{ clerkUserId: 'user_1' }] : [];
          }
          return state.user ? [state.stored ?? row] : [];
        },
      }),
    }),
  })),
  insert: vi.fn((table: unknown) => ({
    values: (inserted: unknown) => ({
      onConflictDoUpdate: (config: {
        set: Record<string, unknown>;
        setWhere: unknown;
      }) => ({
        returning: async () => {
          state.setWhere = config.setWhere;
          // Postgres skips the update, and returns no row, for a stale snapshot.
          if (state.stale) return [];
          state.steps.push('upsert');
          state.insertedValues = inserted;
          state.conflictSet = config.set;
          state.user = true;
          return [row];
        },
      }),
      onConflictDoNothing: () => {
        if (table === deletedUsers) {
          return Promise.resolve().then(() => {
            state.steps.push('tombstone');
            state.tombstone = true;
          });
        }
        return {
          returning: async () => {
            if (state.user) return [];
            state.steps.push('insert');
            state.insertedValues = inserted;
            state.user = true;
            return [row];
          },
        };
      },
    }),
  })),
  delete: vi.fn(() => ({
    where: async () => {
      state.steps.push('delete');
      state.user = false;
    },
  })),
  transaction: async <T>(run: (tx: unknown) => Promise<T>) => run(fake),
};
holder.db = fake;

describe('user-store', () => {
  beforeEach(() => {
    state.tombstone = false;
    state.user = false;
    state.stored = undefined;
    state.stale = false;
    state.setWhere = undefined;
    state.steps = [];
    state.insertedValues = undefined;
    state.conflictSet = undefined;
  });

  it('locks the user, then upserts without overwriting the locale', async () => {
    const result = await upsertUser(values);

    expect(result).toBe(row);
    expect(state.steps).toEqual(['lock', 'upsert']);
    expect(state.insertedValues).toMatchObject({
      clerkUserId: 'user_1',
      locale: 'bg',
    });
    expect(state.conflictSet).toMatchObject({
      email: 'ana@example.com',
      displayName: 'Ana',
    });
    expect(state.conflictSet).not.toHaveProperty('locale');
    expect(state.conflictSet?.clerkUpdatedAt).toEqual(new Date(2_000));
    expect(state.conflictSet?.updatedAt).toBeInstanceOf(Date);
  });

  it('only updates when the Clerk snapshot is newer than the stored one', async () => {
    await upsertUser(values);

    const { sql, params } = new PgDialect().sqlToQuery(state.setWhere as SQL);
    expect(sql).toContain('"clerk_updated_at" <');
    expect(params).toEqual([new Date(2_000).toISOString()]);
  });

  it('keeps the stored row when an older snapshot arrives late', async () => {
    const newer = { ...row, email: 'new@example.com', displayName: 'New' };
    state.user = true;
    state.stored = newer;
    state.stale = true;

    const result = await upsertUser({
      ...values,
      email: 'old@example.com',
      displayName: 'Old',
      clerkUpdatedAt: new Date(1_000),
    });

    expect(result).toBe(newer);
    expect(state.steps).toEqual(['lock']);
  });

  it('writes nothing for a user that was deleted', async () => {
    state.tombstone = true;

    expect(await upsertUser(values)).toBeNull();
    expect(state.steps).toEqual(['lock']);
  });

  it('records a tombstone and deletes the row, under the lock', async () => {
    state.user = true;

    await deleteUserByClerkId('user_1');

    expect(state.steps).toEqual(['lock', 'tombstone', 'delete']);
    expect(state.tombstone).toBe(true);
    expect(state.user).toBe(false);
  });

  it('does not bring a user back when a delayed update follows the delete', async () => {
    await upsertUser(values);
    await deleteUserByClerkId('user_1');
    state.steps = [];

    const late = await upsertUser({ ...values, displayName: 'Old name' });

    expect(late).toBeNull();
    expect(state.steps).not.toContain('upsert');
    expect(state.user).toBe(false);
  });

  it('can delete a user that does not exist, and twice', async () => {
    await deleteUserByClerkId('user_1');
    await deleteUserByClerkId('user_1');

    expect(state.tombstone).toBe(true);
  });

  describe('insertUserIfMissing (sign-in fallback)', () => {
    it('creates a missing user without updating anything', async () => {
      const result = await insertUserIfMissing(values);

      expect(result).toBe(row);
      expect(state.steps).toEqual(['lock', 'insert']);
      expect(state.conflictSet).toBeUndefined();
    });

    it('keeps a newer row a webhook stored after the fallback looked', async () => {
      // The caller found no row, then a webhook inserted a newer one.
      const newer = { ...row, email: 'new@example.com', displayName: 'New' };
      state.user = true;
      state.stored = newer;

      const result = await insertUserIfMissing({
        ...values,
        email: 'old@example.com',
        displayName: 'Old',
      });

      expect(result).toBe(newer);
      expect(state.steps).toEqual(['lock']);
      expect(state.conflictSet).toBeUndefined();
    });

    it('does not recreate a user that was deleted', async () => {
      state.tombstone = true;

      expect(await insertUserIfMissing(values)).toBeNull();
      expect(state.steps).toEqual(['lock']);
    });
  });

  it('finds a user by Clerk id, or returns undefined', async () => {
    expect(await findUserByClerkId('user_1')).toBeUndefined();

    state.user = true;

    expect(await findUserByClerkId('user_1')).toBe(row);
  });
});
