import { z } from 'zod';
import type {
  Recipe,
  HowToStep,
  WithContext,
  RestrictedDiet,
  NutritionInformation,
} from 'schema-dts';
import { equipmentKeysOf, type EquipmentKey } from '../equipment/catalog';
import {
  DIETS,
  isHttpUrl,
  type Diet,
  type RecipeInput,
  NUTRITION_FIELDS,
  type NutritionField,
} from './recipe-input';

/** `90` becomes `PT1H30M`, the ISO 8601 duration schema.org expects. */
export const minutesToDuration = (minutes: number): string => {
  const rest = minutes % 60;
  const hours = Math.floor(minutes / 60);
  const hourPart = hours > 0 ? `${hours}H` : '';
  const minutePart = rest > 0 || hours === 0 ? `${rest}M` : '';
  return `PT${hourPart}${minutePart}`;
};

/** Prep plus cook time, or `null` when neither was given. */
export const getTotalMinutes = (
  prepMinutes: number | null,
  cookMinutes: number | null
): number | null =>
  prepMinutes === null && cookMinutes === null
    ? null
    : (prepMinutes ?? 0) + (cookMinutes ?? 0);

type NutritionProperty =
  | 'calories'
  | 'proteinContent'
  | 'carbohydrateContent'
  | 'fatContent'
  | 'saturatedFatContent'
  | 'fiberContent'
  | 'sugarContent'
  | 'sodiumContent';

/**
 * Where each nutrition fact is stored in schema.org, and its unit. schema.org
 * keeps these as text with the unit ("12 g", "250 calories").
 */
const NUTRITION_PROPERTIES: Record<
  NutritionField,
  { property: NutritionProperty; unit: string }
> = {
  calories: { property: 'calories', unit: 'calories' },
  protein: { property: 'proteinContent', unit: 'g' },
  carbohydrates: { property: 'carbohydrateContent', unit: 'g' },
  fat: { property: 'fatContent', unit: 'g' },
  saturatedFat: { property: 'saturatedFatContent', unit: 'g' },
  fiber: { property: 'fiberContent', unit: 'g' },
  sugar: { property: 'sugarContent', unit: 'g' },
  sodium: { property: 'sodiumContent', unit: 'mg' },
};

const SCHEMA_ORG = 'https://schema.org/';

const dietUrl = (diet: Diet): RestrictedDiet => `${SCHEMA_ORG}${diet}`;

/** The nutrition block, or `undefined` when no fact was given. */
const buildNutrition = (
  input: RecipeInput
): NutritionInformation | undefined => {
  const facts: Partial<Record<NutritionProperty, string>> = {};
  for (const field of NUTRITION_FIELDS) {
    const value = input[field];
    if (value !== null) {
      const { property, unit } = NUTRITION_PROPERTIES[field];
      facts[property] = `${value} ${unit}`;
    }
  }
  return Object.keys(facts).length === 0
    ? undefined
    : { '@type': 'NutritionInformation', ...facts };
};

/** Builds the schema.org `Recipe` stored in `recipes.data`. */
export const buildRecipeJsonLd = (input: RecipeInput): WithContext<Recipe> => {
  const total = getTotalMinutes(input.prepMinutes, input.cookMinutes);
  const duration = (value: number | null) =>
    value === null ? undefined : minutesToDuration(value);
  // Empty text and empty lists are left out instead of stored as "".
  const given = (value: string) => (value === '' ? undefined : value);

  return {
    '@context': 'https://schema.org',
    '@type': 'Recipe',
    name: input.name,
    inLanguage: input.language,
    description: given(input.description),
    recipeCategory: given(input.category),
    recipeCuisine: given(input.cuisine),
    keywords: input.keywords.length > 0 ? input.keywords.join(', ') : undefined,
    suitableForDiet:
      input.diets.length > 0 ? input.diets.map(dietUrl) : undefined,
    tool: input.equipment.length > 0 ? input.equipment : undefined,
    recipeIngredient: input.ingredients,
    recipeInstructions: input.steps.map((text): HowToStep => ({
      '@type': 'HowToStep',
      text,
    })),
    prepTime: duration(input.prepMinutes),
    cookTime: duration(input.cookMinutes),
    totalTime: duration(total),
    recipeYield: input.servings === null ? undefined : String(input.servings),
    nutrition: buildNutrition(input),
    isBasedOn: given(input.sourceUrl),
  };
};

/**
 * The stored JSON-LD with the form's fields replaced by the new ones. Fields
 * the form does not manage (an image or an author from a later import) are
 * kept; a field the user cleared is dropped, because the builder leaves it
 * `undefined` and JSON leaves out `undefined`.
 */
export const mergeRecipeJsonLd = (
  stored: unknown,
  built: WithContext<Recipe>
): WithContext<Recipe> =>
  typeof stored === 'object' && stored !== null && !Array.isArray(stored)
    ? { ...stored, ...built }
    : built;

const instructionSchema = z.union([z.string(), z.object({ text: z.string() })]);
const textOrNothing = z.string().nullish().catch(null);
const textOrList = z
  .union([z.string(), z.array(z.string())])
  .nullish()
  .catch(null);
const amount = z.union([z.string(), z.number()]).nullish().catch(null);

const detailsSchema = z.object({
  description: textOrNothing,
  recipeCategory: textOrNothing,
  recipeCuisine: textOrNothing,
  keywords: textOrList,
  suitableForDiet: textOrList,
  tool: textOrList,
  recipeInstructions: z.array(instructionSchema).catch([]),
  recipeYield: z.union([z.string(), z.number()]).nullish().catch(null),
  nutrition: z
    .object({
      calories: amount,
      proteinContent: amount,
      carbohydrateContent: amount,
      fatContent: amount,
      saturatedFatContent: amount,
      fiberContent: amount,
      sugarContent: amount,
      sodiumContent: amount,
    })
    .nullish()
    .catch(null),
  isBasedOn: textOrNothing,
});

/** What the detail page and the edit form read from the stored JSON-LD. */
export interface RecipeDetails {
  steps: string[];
  servings: string | null;
  description: string | null;
  category: string | null;
  cuisine: string | null;
  keywords: string[];
  diets: Diet[];
  equipment: EquipmentKey[];
  /** Per serving; `null` for a fact that was not given. */
  nutrition: Record<NutritionField, number | null>;
  /** A web link, or `null`. Anything else is dropped. */
  sourceUrl: string | null;
}

const EMPTY_NUTRITION: Record<NutritionField, number | null> = {
  calories: null,
  protein: null,
  carbohydrates: null,
  fat: null,
  saturatedFat: null,
  fiber: null,
  sugar: null,
  sodium: null,
};

const EMPTY_DETAILS: RecipeDetails = {
  steps: [],
  servings: null,
  description: null,
  category: null,
  cuisine: null,
  keywords: [],
  diets: [],
  equipment: [],
  nutrition: EMPTY_NUTRITION,
  sourceUrl: null,
};

/**
 * The first whole number token (sign, decimals and exponent) in "12 g" or
 * "250 calories". Small values are stored in exponent form ("1e-7 g"), so
 * reading only the leading digits would turn them into 1.
 */
const AMOUNT_PATTERN = /[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i;

/** The first number in the text, or `null` if it is missing or not allowed. */
const parseAmount = (value: string | number | null | undefined) => {
  const amount =
    typeof value === 'number'
      ? value
      : Number(AMOUNT_PATTERN.exec(value ?? '')?.[0] ?? Number.NaN);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
};

/** Trimmed text, or `null` when there is none (`||` on purpose: "" is none). */
const clean = (value: string | null | undefined) => value?.trim() || null;

const toItems = (
  value: string | string[] | null | undefined,
  splitOnCommas: boolean
): string[] => {
  if (Array.isArray(value)) return value;
  if (value === null || value === undefined) return [];
  return splitOnCommas ? value.split(',') : [value];
};

/** A text or a list of texts as a list of non-empty, trimmed texts. */
const toList = (
  value: string | string[] | null | undefined,
  splitOnCommas: boolean
) =>
  toItems(value, splitOnCommas)
    .map(item => item.trim())
    .filter(item => item !== '');

/**
 * Reads the recipe's own facts from stored JSON-LD. The stored data is
 * validated, not trusted: other tools and later importers write the same
 * column, instructions can be plain strings or `HowToStep` objects, and a
 * link is only kept when it is a web link.
 */
export const readRecipeDetails = (data: unknown): RecipeDetails => {
  const parsed = detailsSchema.safeParse(data);
  if (!parsed.success) return EMPTY_DETAILS;

  const { data: json } = parsed;
  const servings = json.recipeYield;
  const nutrition = json.nutrition;
  const link = clean(json.isBasedOn);
  const dietNames = new Set(
    toList(json.suitableForDiet, false).map(item =>
      item.startsWith(SCHEMA_ORG) ? item.slice(SCHEMA_ORG.length) : item
    )
  );

  return {
    steps: json.recipeInstructions
      .map(item => (typeof item === 'string' ? item : item.text))
      .filter(step => step.trim() !== ''),
    servings:
      servings === null || servings === undefined ? null : String(servings),
    description: clean(json.description),
    category: clean(json.recipeCategory),
    cuisine: clean(json.recipeCuisine),
    keywords: [...new Set(toList(json.keywords, true))],
    diets: DIETS.filter(diet => dietNames.has(diet)),
    equipment: equipmentKeysOf(toList(json.tool, false)),
    nutrition: nutrition
      ? {
          calories: parseAmount(nutrition.calories),
          protein: parseAmount(nutrition.proteinContent),
          carbohydrates: parseAmount(nutrition.carbohydrateContent),
          fat: parseAmount(nutrition.fatContent),
          saturatedFat: parseAmount(nutrition.saturatedFatContent),
          fiber: parseAmount(nutrition.fiberContent),
          sugar: parseAmount(nutrition.sugarContent),
          sodium: parseAmount(nutrition.sodiumContent),
        }
      : EMPTY_NUTRITION,
    sourceUrl: link !== null && isHttpUrl(link) ? link : null,
  };
};
