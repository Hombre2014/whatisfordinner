import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  currentUser: vi.fn(),
  findUserByClerkId: vi.fn(),
  insertUserIfMissing: vi.fn(),
}));

vi.mock('@clerk/nextjs/server', () => ({
  auth: mocks.auth,
  currentUser: mocks.currentUser,
}));
vi.mock('./user-store', () => ({
  findUserByClerkId: mocks.findUserByClerkId,
  insertUserIfMissing: mocks.insertUserIfMissing,
}));

const { getOrCreateCurrentUser } = await import('./current-user');

const row = { id: 'uuid-1', clerkUserId: 'user_1' };

describe('getOrCreateCurrentUser', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.auth.mockResolvedValue({ userId: 'user_1' });
  });

  it('returns null for a visitor without touching the database', async () => {
    mocks.auth.mockResolvedValue({ userId: null });

    expect(await getOrCreateCurrentUser()).toBeNull();
    expect(mocks.findUserByClerkId).not.toHaveBeenCalled();
  });

  it('returns the existing row', async () => {
    mocks.findUserByClerkId.mockResolvedValue(row);

    expect(await getOrCreateCurrentUser()).toBe(row);
    expect(mocks.currentUser).not.toHaveBeenCalled();
    expect(mocks.insertUserIfMissing).not.toHaveBeenCalled();
  });

  it('creates the row from the Clerk session when the webhook is late', async () => {
    mocks.findUserByClerkId.mockResolvedValue(undefined);
    mocks.currentUser.mockResolvedValue({
      id: 'user_1',
      primaryEmailAddress: { emailAddress: 'ana@example.com' },
      firstName: 'Ana',
      lastName: null,
      username: null,
      updatedAt: 1_700_000_000_000,
    });
    mocks.insertUserIfMissing.mockResolvedValue(row);

    expect(await getOrCreateCurrentUser()).toBe(row);
    expect(mocks.insertUserIfMissing).toHaveBeenCalledWith({
      clerkUserId: 'user_1',
      email: 'ana@example.com',
      displayName: 'Ana',
      locale: 'en',
      clerkUpdatedAt: new Date(1_700_000_000_000),
    });
  });

  it('returns null when the user was deleted', async () => {
    mocks.findUserByClerkId.mockResolvedValue(undefined);
    mocks.currentUser.mockResolvedValue({
      id: 'user_1',
      primaryEmailAddress: { emailAddress: 'ana@example.com' },
      firstName: null,
      lastName: null,
      username: null,
      updatedAt: 1_700_000_000_000,
    });
    mocks.insertUserIfMissing.mockResolvedValue(null);

    expect(await getOrCreateCurrentUser()).toBeNull();
  });

  it.each([
    ['no Clerk user', null],
    ['no primary email', { id: 'user_1', primaryEmailAddress: null }],
  ])('returns null when there is %s', async (_name, clerkUser) => {
    mocks.findUserByClerkId.mockResolvedValue(undefined);
    mocks.currentUser.mockResolvedValue(clerkUser);

    expect(await getOrCreateCurrentUser()).toBeNull();
    expect(mocks.insertUserIfMissing).not.toHaveBeenCalled();
  });
});
