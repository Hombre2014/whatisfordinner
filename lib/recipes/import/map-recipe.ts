import { hasLocale } from 'next-intl';
import { routing, type AppLocale } from '@/i18n/routing';
import { parseServings } from '../scale-ingredient';
import {
  DIETS,
  MAX_DESCRIPTION_LENGTH,
  MAX_INGREDIENT_LENGTH,
  MAX_KEYWORD_LENGTH,
  MAX_KEYWORDS,
  MAX_LABEL_LENGTH,
  MAX_MINUTES,
  MAX_NAME_LENGTH,
  MAX_NUTRITION_VALUE,
  MAX_STEP_LENGTH,
  isHttpUrl,
  recipeInputSchema,
  type Diet,
  type RecipeInput,
} from '../recipe-input';
import { htmlToLines, htmlToText } from './html-text';

/**
 * Turns the schema.org `Recipe` of an imported page into our recipe fields.
 * The page is untrusted, so every value is read defensively (JSON-LD allows a
 * text, a list or an object almost everywhere) and the result is validated
 * with the same Zod schema as the recipe form before it can be stored.
 */

export type MappedRecipe =
  | {
      ok: true;
      input: RecipeInput;
      /** The photo's address, made absolute, or `null`. */
      imageUrl: string | null;
    }
  | { ok: false; error: 'invalidRecipe' };

export interface MapContext {
  /** The page the recipe came from, to resolve relative addresses. */
  pageUrl: string | null;
  /** The `lang` of the page's `<html>` tag, if it has one. */
  pageLanguage: string | null;
  /** The language of the user's screen: the last choice for the language. */
  uiLocale: AppLocale;
  /** The link kept with the recipe (`''` for none). */
  sourceUrl: string;
}

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A value as a list: a list stays, nothing is empty, anything else is one. */
const toArray = (value: unknown): unknown[] =>
  Array.isArray(value)
    ? value
    : value === undefined || value === null
      ? []
      : [value];

/** A text or a number as text; everything else is nothing. */
const asText = (value: unknown): string | null =>
  typeof value === 'string'
    ? value
    : typeof value === 'number' && Number.isFinite(value)
      ? String(value)
      : null;

const clip = (text: string, max: number) =>
  text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;

/** One line of plain text, cut to `max`; `''` when there is none. */
const line = (value: unknown, max: number): string => {
  const text = asText(value);
  return text === null ? '' : clip(htmlToText(text), max);
};

/** The first non-empty line among a value that may be a list. */
const firstLine = (value: unknown, max: number): string =>
  toArray(value)
    .map(item => line(item, max))
    .find(text => text !== '') ?? '';

const SECTION_TYPES = /^(?:https?:\/\/schema\.org\/)?HowToSection$/i;

/** The steps of `recipeInstructions`, which has many shapes. */
const readSteps = (value: unknown, depth = 0): string[] => {
  if (depth > 4) return [];
  const steps: string[] = [];

  for (const item of toArray(value)) {
    if (typeof item === 'string') {
      steps.push(...htmlToLines(item));
      continue;
    }
    if (!isObject(item)) continue;

    const nested = item.itemListElement ?? item.steps;
    if (nested !== undefined) {
      const inner = readSteps(nested, depth + 1);
      const title = SECTION_TYPES.test(asText(item['@type']) ?? '')
        ? line(item.name, MAX_STEP_LENGTH)
        : '';
      // A section's name says what its steps are for ("For the sauce").
      if (title !== '' && inner.length > 0) inner[0] = `${title}: ${inner[0]}`;
      steps.push(...inner);
      continue;
    }
    // A step's `text` is the instruction; its `name` is often only a title.
    const own = htmlToLines(asText(item.text) ?? asText(item.name) ?? '');
    steps.push(...own);
  }
  return steps.map(step => clip(step, MAX_STEP_LENGTH));
};

const DURATION =
  /^P(?:(\d+(?:[.,]\d+)?)W)?(?:(\d+(?:[.,]\d+)?)D)?(?:T(?:(\d+(?:[.,]\d+)?)H)?(?:(\d+(?:[.,]\d+)?)M)?(?:(\d+(?:[.,]\d+)?)S)?)?$/i;

/**
 * An ISO 8601 duration (`PT1H30M`, `P1DT2H`) as whole minutes, or `null` when
 * it is missing, unreadable, zero or longer than the form allows.
 */
export const parseDuration = (value: unknown): number | null => {
  const text = asText(value)?.trim();
  if (!text) return null;
  const match = DURATION.exec(text);
  if (!match) return null;

  const [weeks, days, hours, minutes, seconds] = match
    .slice(1)
    .map(part => (part === undefined ? 0 : Number(part.replace(',', '.'))));
  const total = Math.round(
    weeks * 10080 + days * 1440 + hours * 60 + minutes + seconds / 60
  );
  return total >= 1 && total <= MAX_MINUTES ? total : null;
};

/** The number of servings from `recipeYield` (text, number or a list). */
const readServings = (value: unknown): number | null => {
  for (const item of toArray(value)) {
    const servings = parseServings(asText(item));
    if (servings !== null) return servings;
  }
  return null;
};

const SCHEMA_PREFIX = /^https?:\/\/schema\.org\//i;

const readDiets = (value: unknown): Diet[] => {
  const names = new Set(
    toArray(value)
      .map(item => asText(item)?.trim().replace(SCHEMA_PREFIX, ''))
      .filter((name): name is string => name !== undefined && name !== '')
  );
  return DIETS.filter(diet => names.has(diet));
};

const readKeywords = (value: unknown): string[] => {
  const seen = new Set<string>();
  const keywords: string[] = [];
  for (const item of toArray(value)) {
    const text = asText(item);
    const parts =
      text === null ? [] : Array.isArray(value) ? [text] : text.split(',');
    for (const part of parts) {
      const keyword = htmlToText(part);
      const key = keyword.toLowerCase();
      if (
        keyword !== '' &&
        keyword.length <= MAX_KEYWORD_LENGTH &&
        !seen.has(key)
      ) {
        seen.add(key);
        keywords.push(keyword);
      }
    }
  }
  return keywords.slice(0, MAX_KEYWORDS);
};

const AMOUNT = /[+-]?(?:\d+[.,]?\d*|[.,]\d+)/;

/** The first number in "12 g" or 250, or `null`. */
const readAmount = (value: unknown): number | null => {
  const text = asText(value);
  const found = text === null ? undefined : AMOUNT.exec(text)?.[0];
  const amount =
    found === undefined ? Number.NaN : Number(found.replace(',', '.'));
  return Number.isFinite(amount) && amount >= 0 && amount <= MAX_NUTRITION_VALUE
    ? amount
    : null;
};

/** Sodium is asked in milligrams, but some pages give grams. */
const readSodium = (value: unknown): number | null => {
  const amount = readAmount(value);
  if (amount === null) return null;
  const text = asText(value) ?? '';
  const inGrams = /\d\s*(?:g|gr|gram|grams)\b/i.test(text) && !/mg/i.test(text);
  const result = inGrams ? amount * 1000 : amount;
  return result <= MAX_NUTRITION_VALUE ? result : null;
};

const NUTRITION_NULL = {
  calories: null,
  protein: null,
  carbohydrates: null,
  fat: null,
  saturatedFat: null,
  fiber: null,
  sugar: null,
  sodium: null,
};

const readNutrition = (value: unknown) => {
  if (!isObject(value)) return NUTRITION_NULL;
  return {
    calories: readAmount(value.calories),
    protein: readAmount(value.proteinContent),
    carbohydrates: readAmount(value.carbohydrateContent),
    fat: readAmount(value.fatContent),
    saturatedFat: readAmount(value.saturatedFatContent),
    fiber: readAmount(value.fiberContent),
    sugar: readAmount(value.sugarContent),
    sodium: readSodium(value.sodiumContent),
  };
};

/** The address as an absolute http(s) address, or `null` when it is not one. */
const resolveHttpUrl = (
  candidate: unknown,
  pageUrl: string | null
): string | null => {
  // Only a text can be an address: the number 5 is not the page "5".
  if (typeof candidate !== 'string' || candidate.trim() === '') return null;
  try {
    const resolved = new URL(candidate.trim(), pageUrl ?? undefined).href;
    return isHttpUrl(resolved) ? resolved : null;
  } catch {
    // Not an address.
    return null;
  }
};

/**
 * The address of the first usable picture, made absolute. A picture is a text
 * or an `ImageObject`; of an object, `url` is tried first and then
 * `contentUrl`, each until one is a usable address (an empty `url` does not
 * hide a good `contentUrl`).
 */
const readImageUrl = (
  value: unknown,
  pageUrl: string | null
): string | null => {
  for (const item of toArray(value)) {
    const candidates = isObject(item) ? [item.url, item.contentUrl] : [item];
    for (const candidate of candidates) {
      const resolved = resolveHttpUrl(candidate, pageUrl);
      if (resolved !== null) return resolved;
    }
  }
  return null;
};

/** The language from `inLanguage` or the page, when it is one we support. */
const readLanguage = (node: Json, context: MapContext): AppLocale => {
  const candidates = [
    ...toArray(node.inLanguage).map(item =>
      isObject(item) ? asText(item.alternateName) : asText(item)
    ),
    context.pageLanguage,
  ];
  for (const candidate of candidates) {
    const primary = candidate?.trim().toLowerCase().split(/[-_]/)[0];
    if (primary !== undefined && hasLocale(routing.locales, primary)) {
      return primary;
    }
  }
  return context.uiLocale;
};

/**
 * Maps the `Recipe` node to a validated `RecipeInput`. The prep and cook times
 * come from their own fields; a page that only gives a total time has it
 * stored as the cook time, because the total is always prep plus cook.
 */
export const mapRecipe = (node: Json, context: MapContext): MappedRecipe => {
  const prep = parseDuration(node.prepTime);
  const cook = parseDuration(node.cookTime);
  const total = parseDuration(node.totalTime);
  const onlyTotal = prep === null && cook === null;

  const parsed = recipeInputSchema.safeParse({
    name: firstLine(node.name, MAX_NAME_LENGTH),
    language: readLanguage(node, context),
    description: clip(
      htmlToLines(asText(toArray(node.description)[0]) ?? '').join('\n'),
      MAX_DESCRIPTION_LENGTH
    ),
    category: firstLine(node.recipeCategory, MAX_LABEL_LENGTH),
    cuisine: firstLine(node.recipeCuisine, MAX_LABEL_LENGTH),
    keywords: readKeywords(node.keywords),
    diets: readDiets(node.suitableForDiet),
    ingredients: toArray(node.recipeIngredient ?? node.ingredients)
      .map(item => line(item, MAX_INGREDIENT_LENGTH))
      .filter(text => text !== ''),
    steps: readSteps(node.recipeInstructions),
    prepMinutes: prep,
    cookMinutes: onlyTotal ? total : cook,
    servings: readServings(node.recipeYield),
    ...readNutrition(node.nutrition),
    sourceUrl: context.sourceUrl,
  });
  if (!parsed.success) return { ok: false, error: 'invalidRecipe' };

  return {
    ok: true,
    input: parsed.data,
    imageUrl: readImageUrl(node.image, context.pageUrl),
  };
};
