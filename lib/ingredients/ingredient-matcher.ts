/**
 * Finds the canonical ingredient for a name read from a recipe line
 * ("extra virgin olive oil" -> the `olive-oil` entry). Pure: it works on a list
 * of known names given to it, so the database is only touched by the caller.
 * A name that matches nothing is not an error; the line just stays unlinked.
 */

export type IngredientLocale = 'en' | 'bg';

export interface IngredientNameEntry {
  ingredientId: string;
  locale: IngredientLocale;
  /** Any spelling; it is normalized here. */
  name: string;
}

export interface IngredientMatcher {
  /** The id of the ingredient the name stands for, or `null`. */
  match: (name: string, locale: IngredientLocale) => string | null;
}

/** Words that describe the state or size of an ingredient, not what it is. */
const DESCRIPTORS = new Set([
  // English
  'fresh',
  'freshly',
  'chopped',
  'diced',
  'minced',
  'sliced',
  'grated',
  'shredded',
  'crushed',
  'peeled',
  'cubed',
  'melted',
  'softened',
  'cooked',
  'raw',
  'dried',
  'frozen',
  'large',
  'medium',
  'small',
  'big',
  'ripe',
  'whole',
  'finely',
  'roughly',
  'thinly',
  'coarsely',
  'organic',
  'boneless',
  'skinless',
  'lean',
  'good',
  'quality',
  'good-quality',
  // Bulgarian
  'пресен',
  'пресна',
  'прясно',
  'пресни',
  'прясен',
  'прясна',
  'прясни',
  'нарязан',
  'нарязана',
  'нарязано',
  'нарязани',
  'накълцан',
  'накълцана',
  'накълцано',
  'накълцани',
  'настърган',
  'настъргана',
  'настъргани',
  'счукан',
  'счукана',
  'счукани',
  'обелен',
  'обелена',
  'обелени',
  'големи',
  'голям',
  'голяма',
  'голямо',
  'среден',
  'средна',
  'средно',
  'средни',
  'малък',
  'малка',
  'малко',
  'малки',
  'зрял',
  'зряла',
  'зрели',
  'замразен',
  'замразена',
  'замразени',
  'сварен',
  'сварена',
  'сварени',
  'добър',
  'добра',
]);

/** Lower case, letters and digits only, one space between words. */
export const normalizeIngredientName = (text: string): string =>
  text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** The English singular forms a plural word may have. */
const singularForms = (word: string): string[] => {
  const forms: string[] = [];
  if (word.length > 3 && word.endsWith('ies')) {
    forms.push(`${word.slice(0, -3)}y`);
  }
  if (word.length > 3 && word.endsWith('oes')) {
    forms.push(word.slice(0, -2));
  }
  if (word.length > 3 && word.endsWith('ves')) {
    forms.push(`${word.slice(0, -3)}f`, `${word.slice(0, -3)}fe`);
  }
  if (word.length > 3 && /(?:s|x|z|ch|sh)es$/.test(word)) {
    forms.push(word.slice(0, -2));
  }
  if (word.length > 2 && word.endsWith('s') && !word.endsWith('ss')) {
    forms.push(word.slice(0, -1));
  }
  return forms;
};

/** The phrase as it is, then with its last word made singular. */
const variants = (words: string[]): string[] => {
  const head = words.slice(0, -1);
  const last = words[words.length - 1];
  return [
    words.join(' '),
    ...singularForms(last).map(form => [...head, form].join(' ')),
  ];
};

/** Every end of the phrase, longest first, but not the whole phrase. */
const tails = (words: string[]): string[][] =>
  words.slice(1).map((_, index) => words.slice(index + 1));

/** Builds a matcher over the known names. */
export const createIngredientMatcher = (
  entries: readonly IngredientNameEntry[]
): IngredientMatcher => {
  const index = new Map<string, string>();
  for (const entry of entries) {
    const key = `${entry.locale}\0${normalizeIngredientName(entry.name)}`;
    // The first spelling wins, so a repeated name cannot change the answer.
    if (!index.has(key)) index.set(key, entry.ingredientId);
  }

  const lookup = (words: string[], locale: IngredientLocale) => {
    const other = locale === 'en' ? 'bg' : 'en';
    for (const phrase of variants(words)) {
      for (const where of [locale, other]) {
        const id = index.get(`${where}\0${phrase}`);
        if (id !== undefined) return id;
      }
    }
    return null;
  };

  return {
    match: (name, locale) => {
      const words = normalizeIngredientName(name)
        .split(' ')
        .filter(word => word !== '');
      if (words.length === 0) return null;

      // The phrase as written first, then its end, longest first: a known
      // compound such as "minced beef" must win over "beef" in "fresh minced
      // beef", so descriptors are removed only after these tries.
      const plain = words.filter(word => !DESCRIPTORS.has(word));
      const attempts = [words, ...tails(words), plain, ...tails(plain)];
      for (const attempt of attempts) {
        if (attempt.length === 0) continue;
        const found = lookup(attempt, locale);
        if (found !== null) return found;
      }
      return null;
    },
  };
};
