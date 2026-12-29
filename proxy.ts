import { clerkMiddleware } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import createMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';
import {
  getLocaleFromPath,
  isNonPagePath,
  isProtectedPath,
} from './lib/route-access';

const intlMiddleware = createMiddleware(routing);

/**
 * `proxy.ts` is the Next.js 16 name for `middleware.ts`. Clerk runs first so
 * `auth()` works everywhere. For pages it sends visitors without a session to
 * the sign-in page of their language, and otherwise hands over to next-intl,
 * which redirects unprefixed paths to `/en/...` or `/bg/...`.
 *
 * This only gates page navigation. Every Server Action and Route Handler that
 * reads or writes user data must still check the user itself.
 */
export default clerkMiddleware(async (auth, req) => {
  const { pathname, search } = req.nextUrl;
  if (isNonPagePath(pathname)) return NextResponse.next();

  if (isProtectedPath(pathname)) {
    const { userId } = await auth();
    if (!userId) {
      const locale = getLocaleFromPath(pathname) ?? routing.defaultLocale;
      const signIn = new URL(`/${locale}/sign-in`, req.url);
      signIn.searchParams.set('redirect_url', `${pathname}${search}`);
      return NextResponse.redirect(signIn);
    }
  }

  return intlMiddleware(req);
});

export const config = {
  matcher: [
    // Skip Next.js internals and static files (Clerk's recommended matcher),
    // plus `_vercel`.
    '/((?!_next|_vercel|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|wasm)).*)',
    // Always run for API routes, so `auth()` works in route handlers.
    '/(api|trpc)(.*)',
    // Clerk's frontend API proxy.
    '/__clerk/(.*)',
  ],
};
