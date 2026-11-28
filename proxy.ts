import createMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';

/**
 * Redirects `/` and other unprefixed paths to a locale (`/en/...` or
 * `/bg/...`). `proxy.ts` is the Next.js 16 name for `middleware.ts`.
 */
export default createMiddleware(routing);

export const config = {
  // Skip API routes, Next.js internals and files with an extension
  // (favicon, images, ...).
  matcher: '/((?!api|trpc|_next|_vercel|.*\\..*).*)',
};
