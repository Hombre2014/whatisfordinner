import { bgBG } from '@clerk/localizations/bg-BG';
import { enUS } from '@clerk/localizations/en-US';
import type { AppLocale } from './routing';

/**
 * Text of Clerk's own forms and user menu per app locale. English is listed
 * explicitly (not left undefined): Clerk ignores an undefined value when the
 * prop changes, so switching from Bulgarian back to English would keep the
 * Bulgarian text. Clerk marks this feature as experimental.
 */
export const CLERK_LOCALIZATIONS: Record<AppLocale, typeof bgBG> = {
  en: enUS,
  bg: bgBG,
};
