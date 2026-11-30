import { hasLocale } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';
import { notFound } from 'next/navigation';
import * as rootParams from 'next/root-params';
import { routing } from './routing';

/**
 * Per-request configuration. The locale comes from the `[locale]` root
 * segment (via `next/root-params`), unless a function such as
 * `getTranslations({ locale })` passes one explicitly.
 */
export default getRequestConfig(async ({ locale }) => {
  if (!locale) {
    const segment = await rootParams.locale();
    if (!hasLocale(routing.locales, segment)) notFound();
    locale = segment;
  }

  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
