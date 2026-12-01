// @vitest-environment node
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  verifyWebhook: vi.fn(),
  upsertUser: vi.fn(),
  deleteUserByClerkId: vi.fn(),
}));

vi.mock('@clerk/nextjs/webhooks', () => ({
  verifyWebhook: mocks.verifyWebhook,
}));
vi.mock('@/lib/users/user-store', () => ({
  upsertUser: mocks.upsertUser,
  deleteUserByClerkId: mocks.deleteUserByClerkId,
}));

const { POST } = await import('./route');

const userData = {
  id: 'user_1',
  primary_email_address_id: 'idn_1',
  email_addresses: [{ id: 'idn_1', email_address: 'ana@example.com' }],
  first_name: 'Ana',
  last_name: null,
  username: null,
  locale: null,
  updated_at: 1_700_000_000_000,
};

const call = () =>
  POST(
    new NextRequest('http://localhost/api/webhooks/clerk', { method: 'POST' })
  );

describe('POST /api/webhooks/clerk', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('rejects a request whose signature does not verify', async () => {
    mocks.verifyWebhook.mockRejectedValue(new Error('bad signature'));

    const res = await call();

    expect(res.status).toBe(400);
    expect(mocks.upsertUser).not.toHaveBeenCalled();
    expect(mocks.deleteUserByClerkId).not.toHaveBeenCalled();
  });

  it.each(['user.created', 'user.updated'])(
    'saves the user on %s',
    async type => {
      mocks.verifyWebhook.mockResolvedValue({ type, data: userData });

      const res = await call();

      expect(res.status).toBe(200);
      expect(mocks.upsertUser).toHaveBeenCalledWith({
        clerkUserId: 'user_1',
        email: 'ana@example.com',
        displayName: 'Ana',
        locale: 'en',
        clerkUpdatedAt: new Date(1_700_000_000_000),
      });
    }
  );

  it('is idempotent: a retried event upserts again without error', async () => {
    mocks.verifyWebhook.mockResolvedValue({
      type: 'user.created',
      data: userData,
    });

    expect((await call()).status).toBe(200);
    expect((await call()).status).toBe(200);
    expect(mocks.upsertUser).toHaveBeenCalledTimes(2);
  });

  it('acknowledges a late event for a user that was deleted', async () => {
    mocks.verifyWebhook.mockResolvedValue({
      type: 'user.updated',
      data: userData,
    });
    mocks.upsertUser.mockResolvedValue(null);

    const res = await call();

    expect(res.status).toBe(200);
    expect(await res.text()).toContain('deleted');
  });

  it('keeps a deleted user deleted when a delayed update follows', async () => {
    const deleted = new Set<string>();
    mocks.deleteUserByClerkId.mockImplementation(async (id: string) => {
      deleted.add(id);
    });
    mocks.upsertUser.mockImplementation(
      async (values: { clerkUserId: string }) =>
        deleted.has(values.clerkUserId) ? null : values
    );

    mocks.verifyWebhook.mockResolvedValueOnce({
      type: 'user.deleted',
      data: { id: 'user_1', deleted: true },
    });
    await call();
    mocks.verifyWebhook.mockResolvedValueOnce({
      type: 'user.updated',
      data: userData,
    });
    const late = await call();

    expect(late.status).toBe(200);
    expect(await late.text()).toBe('Ignored: user deleted');
  });

  it('rejects a user event with a malformed payload', async () => {
    mocks.verifyWebhook.mockResolvedValue({
      type: 'user.created',
      data: { id: 'user_1' },
    });

    expect((await call()).status).toBe(400);
    expect(mocks.upsertUser).not.toHaveBeenCalled();
  });

  it('deletes the user on user.deleted', async () => {
    mocks.verifyWebhook.mockResolvedValue({
      type: 'user.deleted',
      data: { id: 'user_1', deleted: true },
    });

    const res = await call();

    expect(res.status).toBe(200);
    expect(mocks.deleteUserByClerkId).toHaveBeenCalledWith('user_1');
  });

  it('rejects a user.deleted event without an id', async () => {
    mocks.verifyWebhook.mockResolvedValue({
      type: 'user.deleted',
      data: { deleted: true },
    });

    expect((await call()).status).toBe(400);
    expect(mocks.deleteUserByClerkId).not.toHaveBeenCalled();
  });

  it('acknowledges event types it does not handle', async () => {
    mocks.verifyWebhook.mockResolvedValue({
      type: 'session.created',
      data: {},
    });

    const res = await call();

    expect(res.status).toBe(200);
    expect(mocks.upsertUser).not.toHaveBeenCalled();
  });
});
