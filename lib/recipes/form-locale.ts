import { hasLocale } from 'next-intl';
import { routing } from '@/i18n/routing';

/**
 * The page language a recipe form was sent from. It travels in a hidden field,
 * so it is user input: only a supported language is used, anything else gives
 * the default one.
 */
export const readFormLocale = (formData: FormData) => {
  const submitted = formData.get('locale');
  return hasLocale(routing.locales, submitted)
    ? submitted
    : routing.defaultLocale;
};
