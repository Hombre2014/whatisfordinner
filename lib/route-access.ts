import { routing, type AppLocale } from '@/i18n/routing';

/**
 * Pages that need a signed-in user. Home, Help and the sign-in and sign-up
 * pages stay public.
 */
const PROTECTED_PAGES = ['recipes', 'kitchen', 'friends', 'dinner', 'profile'];

const isLocale = (value: string | undefined): value is AppLocale =>
  routing.locales.some(locale => locale === value);

/** The locale prefix of a path (`/bg/recipes` gives `bg`), if it has one. */
export const getLocaleFromPath = (pathname: string): AppLocale | null => {
  const [first] = pathname.split('/').filter(Boolean);
  return isLocale(first) ? first : null;
};

/**
 * True for a localized path that needs a user, such as `/en/recipes` or
 * `/bg/kitchen/5`. Unprefixed paths are false: the language redirect sends
 * them to a prefixed path first, and this check runs again there.
 */
export const isProtectedPath = (pathname: string): boolean => {
  const [locale, page] = pathname.split('/').filter(Boolean);
  return isLocale(locale) && PROTECTED_PAGES.includes(page ?? '');
};

/** Paths the language redirect must not touch (API, internals, Clerk). */
export const isNonPagePath = (pathname: string): boolean =>
  /^\/(api|trpc|_vercel|__clerk)(\/|$)/.test(pathname);
