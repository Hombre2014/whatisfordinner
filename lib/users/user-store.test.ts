import { beforeEach, describe, expect, it, vi } from 'vitest';

const { db } = vi.hoisted(() => {
  const returning = vi.fn();
  const onConflictDoUpdate = vi.fn(() => ({ returning }));
  const values = vi.fn(() => ({ onConflictDoUpdate }));
  const limit = vi.fn();
  const selectWhere = vi.fn(() => ({ limit }));
  const from = vi.fn(() => ({ where: selectWhere }));
  const deleteWhere = vi.fn();
  return {
    db: {
      returning,
      onConflictDoUpdate,
      values,
      limit,
      selectWhere,
      deleteWhere,
      insert: vi.fn(() => ({ values })),
      select: vi.fn(() => ({ from })),
      delete: vi.fn(() => ({ where: deleteWhere })),
    },
  };
});

vi.mock('@/lib/db', () => ({ getDb: () => db }));

const { deleteUserByClerkId, findUserByClerkId, upsertUser } =
  await import('./user-store');

const row = {
  id: 'uuid-1',
  clerkUserId: 'user_1',
  email: 'ana@example.com',
  displayName: 'Ana',
  locale: 'en' as const,
  createdAt: new Date(0),
  updatedAt: new Date(0),
};

describe('user-store', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('upserts on the Clerk id without overwriting the locale', async () => {
    db.returning.mockResolvedValue([row]);

    const result = await upsertUser({
      clerkUserId: 'user_1',
      email: 'ana@example.com',
      displayName: 'Ana',
      locale: 'bg',
    });

    expect(result).toBe(row);
    expect(db.values).toHaveBeenCalledWith(
      expect.objectContaining({ clerkUserId: 'user_1', locale: 'bg' })
    );
    const [{ set }] = db.onConflictDoUpdate.mock.calls[0] as unknown as [
      { set: Record<string, unknown> },
    ];
    expect(set).toMatchObject({
      email: 'ana@example.com',
      displayName: 'Ana',
    });
    expect(set).not.toHaveProperty('locale');
    expect(set.updatedAt).toBeInstanceOf(Date);
  });

  it('finds a user by Clerk id', async () => {
    db.limit.mockResolvedValue([row]);

    expect(await findUserByClerkId('user_1')).toBe(row);
  });

  it('returns undefined when the user is unknown', async () => {
    db.limit.mockResolvedValue([]);

    expect(await findUserByClerkId('nobody')).toBeUndefined();
  });

  it('deletes a user by Clerk id', async () => {
    db.deleteWhere.mockResolvedValue(undefined);

    await deleteUserByClerkId('user_1');

    expect(db.delete).toHaveBeenCalledOnce();
    expect(db.deleteWhere).toHaveBeenCalledOnce();
  });
});
