// @vitest-environment node
import { NextRequest, NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { intl } = vi.hoisted(() => ({ intl: vi.fn() }));

// Run the handler directly instead of through Clerk's wrapper.
vi.mock('@clerk/nextjs/server', () => ({
  clerkMiddleware: (handler: unknown) => handler,
}));
vi.mock('next-intl/middleware', () => ({ default: () => intl }));

const { default: proxy, config } = await import('./proxy');

type Handler = (
  auth: () => Promise<{ userId: string | null }>,
  req: NextRequest
) => Promise<Response | undefined>;
const run = proxy as unknown as Handler;

const signedOut = async () => ({ userId: null });
const signedIn = async () => ({ userId: 'user_1' });

describe('proxy', () => {
  beforeEach(() => {
    intl.mockReset();
    intl.mockReturnValue(NextResponse.next({ headers: { 'x-intl': '1' } }));
  });

  it('sends a visitor from a protected page to the sign-in page', async () => {
    const res = await run(
      signedOut,
      new NextRequest('http://localhost/bg/recipes?page=2')
    );

    expect(res?.status).toBe(307);
    const location = new URL(res?.headers.get('location') ?? '');
    expect(location.pathname).toBe('/bg/sign-in');
    expect(location.searchParams.get('redirect_url')).toBe(
      '/bg/recipes?page=2'
    );
    expect(intl).not.toHaveBeenCalled();
  });

  it('lets a signed-in user through to the language middleware', async () => {
    const res = await run(
      signedIn,
      new NextRequest('http://localhost/en/kitchen')
    );

    expect(res?.headers.get('x-intl')).toBe('1');
  });

  it.each(['/en', '/en/help', '/bg/sign-in', '/recipes'])(
    'does not require a user for %s',
    async path => {
      const auth = vi.fn(signedOut);
      const res = await run(auth, new NextRequest(`http://localhost${path}`));

      expect(auth).not.toHaveBeenCalled();
      expect(res?.headers.get('x-intl')).toBe('1');
    }
  );

  it('leaves API routes to their own handlers', async () => {
    const res = await run(
      signedOut,
      new NextRequest('http://localhost/api/webhooks/clerk')
    );

    expect(res?.headers.get('x-middleware-next')).toBe('1');
    expect(intl).not.toHaveBeenCalled();
  });

  it('matches pages and API routes', () => {
    expect(config.matcher).toContain('/(api|trpc)(.*)');
  });
});
