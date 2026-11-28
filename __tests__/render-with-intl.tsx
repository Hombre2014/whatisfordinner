import { render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactElement } from 'react';
import type { AppLocale } from '@/i18n/routing';
import bg from '@/messages/bg.json';
import en from '@/messages/en.json';

const MESSAGES = { en, bg } satisfies Record<AppLocale, typeof en>;

/**
 * Renders a component inside the next-intl provider with the real message
 * files, so tests see the same texts as users.
 */
export const renderWithIntl = (ui: ReactElement, locale: AppLocale = 'en') =>
  render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]}>
      {ui}
    </NextIntlClientProvider>
  );
