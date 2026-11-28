import { defineRouting } from 'next-intl/routing';

/**
 * Locale routing. URLs are always prefixed (`/en/recipes`, `/bg/recipes`).
 * A first visit to `/` is redirected using the browser's Accept-Language
 * header (then a cookie remembers the choice), falling back to English.
 */
export const routing = defineRouting({
  locales: ['en', 'bg'],
  defaultLocale: 'en',
});

/** A supported locale code. */
export type AppLocale = (typeof routing.locales)[number];
