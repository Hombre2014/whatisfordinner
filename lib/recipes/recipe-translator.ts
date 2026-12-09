import { createTranslator } from 'next-intl';
import type { AppLocale } from '@/i18n/routing';
import bg from '@/messages/bg.json';
import en from '@/messages/en.json';

const MESSAGES = { en, bg } satisfies Record<AppLocale, typeof en>;

/**
 * A translator for the words that belong to the recipe's own content (the
 * unit after a number, "30 min", "8 servings"), in the language the recipe is
 * written in. The page chrome (headings, buttons) stays in the language of the
 * screen, so an English recipe does not end up half in each language.
 */
export const createRecipeTranslator = (language: AppLocale) =>
  createTranslator({
    locale: language,
    messages: MESSAGES[language],
    namespace: 'Recipes',
  });

/**
 * The raw (not yet formatted) servings message in the recipe's language. It is
 * passed to the client component with the stepper, which formats it itself.
 */
export const getServingsMessage = (language: AppLocale): string =>
  MESSAGES[language].Recipes.detail.servingsCount;
