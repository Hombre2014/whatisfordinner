import type { AppLocale } from '@/i18n/routing';
import type messages from './messages/en.json';

// Makes translation keys and locale codes type-checked. English is the
// reference file; messages/bg.json must have the same keys.
declare module 'next-intl' {
  interface AppConfig {
    Locale: AppLocale;
    Messages: typeof messages;
  }
}
