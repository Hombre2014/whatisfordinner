import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getOrCreateCurrentUser: vi.fn(),
  getLocale: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock('./current-user', () => ({
  getOrCreateCurrentUser: mocks.getOrCreateCurrentUser,
}));
vi.mock('next-intl/server', () => ({ getLocale: mocks.getLocale }));
vi.mock('@/i18n/navigation', () => ({ redirect: mocks.redirect }));

const { requireCurrentUser } = await import('./require-user');

describe('requireCurrentUser', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getLocale.mockResolvedValue('bg');
    // Like the real one, redirect does not return.
    mocks.redirect.mockImplementation(() => {
      throw new Error('NEXT_REDIRECT');
    });
  });

  it('returns the signed-in user', async () => {
    const user = { id: 'user-1' };
    mocks.getOrCreateCurrentUser.mockResolvedValue(user);

    expect(await requireCurrentUser()).toBe(user);
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it('sends a visitor to the sign-in page of their language', async () => {
    mocks.getOrCreateCurrentUser.mockResolvedValue(null);

    await expect(requireCurrentUser()).rejects.toThrow('NEXT_REDIRECT');
    expect(mocks.redirect).toHaveBeenCalledWith({
      href: '/sign-in',
      locale: 'bg',
    });
  });
});
