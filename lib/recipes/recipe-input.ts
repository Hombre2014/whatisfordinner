import { z } from 'zod';
import { EQUIPMENT_KEYS } from '../equipment/catalog';
import { routing } from '@/i18n/routing';

/** Upper bounds, so one request cannot store an unbounded amount of text. */
export const MAX_NAME_LENGTH = 200;
export const MAX_INGREDIENTS = 100;
export const MAX_INGREDIENT_LENGTH = 300;
export const MAX_STEPS = 100;
export const MAX_STEP_LENGTH = 2000;
export const MAX_DESCRIPTION_LENGTH = 2000;
/** Category and cuisine. */
export const MAX_LABEL_LENGTH = 100;
export const MAX_KEYWORDS = 20;
export const MAX_KEYWORD_LENGTH = 50;
export const MAX_URL_LENGTH = 2000;
/** One week, in minutes. */
export const MAX_MINUTES = 10_080;
export const MAX_SERVINGS = 1000;
/** Grams (or milligrams, or calories) in one serving. */
export const MAX_NUTRITION_VALUE = 100_000;

/** The diets schema.org knows (`RestrictedDiet`), in the order they are shown. */
export const DIETS = [
  'VeganDiet',
  'VegetarianDiet',
  'GlutenFreeDiet',
  'LowLactoseDiet',
  'LowCalorieDiet',
  'LowFatDiet',
  'LowSaltDiet',
  'DiabeticDiet',
  'HalalDiet',
  'KosherDiet',
  'HinduDiet',
] as const;

export type Diet = (typeof DIETS)[number];

/** The nutrition facts of one serving, in the order they are shown. */
export const NUTRITION_FIELDS = [
  'calories',
  'protein',
  'carbohydrates',
  'fat',
  'saturatedFat',
  'fiber',
  'sugar',
  'sodium',
] as const;

export type NutritionField = (typeof NUTRITION_FIELDS)[number];

/** Only web links: `javascript:` and other schemes must never become a link. */
export const isHttpUrl = (value: string): boolean => {
  try {
    const { protocol } = new URL(value);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
};

const minutes = z.number().int().min(0).max(MAX_MINUTES).nullable();
const nutritionValue = z.number().min(0).max(MAX_NUTRITION_VALUE).nullable();
const label = z.string().trim().max(MAX_LABEL_LENGTH);

/** What the recipe form is allowed to submit. */
export const recipeInputSchema = z.object({
  name: z.string().trim().min(1).max(MAX_NAME_LENGTH),
  language: z.enum(routing.locales),
  description: z.string().trim().max(MAX_DESCRIPTION_LENGTH),
  category: label,
  cuisine: label,
  keywords: z
    .array(z.string().trim().min(1).max(MAX_KEYWORD_LENGTH))
    .max(MAX_KEYWORDS),
  diets: z.array(z.enum(DIETS)).max(DIETS.length),
  equipment: z.array(z.enum(EQUIPMENT_KEYS)).max(EQUIPMENT_KEYS.length),
  ingredients: z
    .array(z.string().trim().min(1).max(MAX_INGREDIENT_LENGTH))
    .min(1)
    .max(MAX_INGREDIENTS),
  steps: z
    .array(z.string().trim().min(1).max(MAX_STEP_LENGTH))
    .min(1)
    .max(MAX_STEPS),
  prepMinutes: minutes,
  cookMinutes: minutes,
  servings: z.number().int().min(1).max(MAX_SERVINGS).nullable(),
  calories: nutritionValue,
  protein: nutritionValue,
  carbohydrates: nutritionValue,
  fat: nutritionValue,
  saturatedFat: nutritionValue,
  fiber: nutritionValue,
  sugar: nutritionValue,
  sodium: nutritionValue,
  // Empty means "no link". The link is never fetched, only shown.
  sourceUrl: z
    .string()
    .trim()
    .max(MAX_URL_LENGTH)
    .refine(value => value === '' || isHttpUrl(value)),
});

/** A validated recipe, ready to store. */
export type RecipeInput = z.infer<typeof recipeInputSchema>;

/** The form fields that can show an error. */
export type RecipeField = keyof RecipeInput;

/** Why a field was rejected; the form turns this into a translated message. */
export type FieldError = 'required' | 'tooLong' | 'invalid';

export type RecipeFormErrors = Partial<Record<RecipeField, FieldError>>;

/** The raw text of the form, kept to fill the form again after an error. */
export interface RecipeFormValues extends Record<NutritionField, string> {
  name: string;
  language: string;
  description: string;
  category: string;
  cuisine: string;
  /** One text field, keywords separated by commas. */
  keywords: string;
  diets: string[];
  equipment: string[];
  ingredients: string[];
  steps: string[];
  prepMinutes: string;
  cookMinutes: string;
  servings: string;
  sourceUrl: string;
}

/** A form with nothing filled in. */
export const EMPTY_RECIPE_FORM_VALUES: RecipeFormValues = {
  name: '',
  language: '',
  description: '',
  category: '',
  cuisine: '',
  keywords: '',
  diets: [],
  equipment: [],
  ingredients: [],
  steps: [],
  prepMinutes: '',
  cookMinutes: '',
  servings: '',
  calories: '',
  protein: '',
  carbohydrates: '',
  fat: '',
  saturatedFat: '',
  fiber: '',
  sugar: '',
  sodium: '',
  sourceUrl: '',
};

const text = (data: FormData, key: string) => {
  const value = data.get(key);
  return typeof value === 'string' ? value : '';
};

/** Rows left blank are dropped: the form always offers a spare empty row. */
const rows = (data: FormData, key: string) =>
  data
    .getAll(key)
    .filter((value): value is string => typeof value === 'string')
    .filter(value => value.trim() !== '');

/** Reads the submitted form as plain strings. Nothing is trusted yet. */
export const readRecipeForm = (data: FormData): RecipeFormValues => ({
  name: text(data, 'name'),
  language: text(data, 'language'),
  description: text(data, 'description'),
  category: text(data, 'category'),
  cuisine: text(data, 'cuisine'),
  keywords: text(data, 'keywords'),
  diets: rows(data, 'diets'),
  equipment: rows(data, 'equipment'),
  ingredients: rows(data, 'ingredients'),
  steps: rows(data, 'steps'),
  prepMinutes: text(data, 'prepMinutes'),
  cookMinutes: text(data, 'cookMinutes'),
  servings: text(data, 'servings'),
  calories: text(data, 'calories'),
  protein: text(data, 'protein'),
  carbohydrates: text(data, 'carbohydrates'),
  fat: text(data, 'fat'),
  saturatedFat: text(data, 'saturatedFat'),
  fiber: text(data, 'fiber'),
  sugar: text(data, 'sugar'),
  sodium: text(data, 'sodium'),
  sourceUrl: text(data, 'sourceUrl'),
});

/** Empty text is "not given"; anything else must be a number. */
const toNumber = (value: string) =>
  value.trim() === '' ? null : Number(value);

/** Keywords separated by commas; blanks and repeats (any case) are dropped. */
export const splitKeywords = (value: string): string[] => {
  const seen = new Set<string>();
  const keywords: string[] = [];
  for (const part of value.split(',')) {
    const keyword = part.trim();
    const key = keyword.toLowerCase();
    if (keyword !== '' && !seen.has(key)) {
      seen.add(key);
      keywords.push(keyword);
    }
  }
  return keywords;
};

const toFieldError = (issue: z.core.$ZodIssue): FieldError => {
  const origin = 'origin' in issue ? issue.origin : undefined;
  const isSized = origin === 'string' || origin === 'array';
  if (issue.code === 'too_small' && isSized) return 'required';
  if (issue.code === 'too_big' && isSized) return 'tooLong';
  return 'invalid';
};

/** Validates the form values with Zod and reports the first error per field. */
export const validateRecipeForm = (
  values: RecipeFormValues
):
  { ok: true; data: RecipeInput } | { ok: false; errors: RecipeFormErrors } => {
  const result = recipeInputSchema.safeParse({
    ...values,
    keywords: splitKeywords(values.keywords),
    diets: [...new Set(values.diets)],
    equipment: [...new Set(values.equipment)],
    prepMinutes: toNumber(values.prepMinutes),
    cookMinutes: toNumber(values.cookMinutes),
    servings: toNumber(values.servings),
    calories: toNumber(values.calories),
    protein: toNumber(values.protein),
    carbohydrates: toNumber(values.carbohydrates),
    fat: toNumber(values.fat),
    saturatedFat: toNumber(values.saturatedFat),
    fiber: toNumber(values.fiber),
    sugar: toNumber(values.sugar),
    sodium: toNumber(values.sodium),
  });
  if (result.success) return { ok: true, data: result.data };

  const errors: RecipeFormErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && !(field in errors)) {
      errors[field as RecipeField] = toFieldError(issue);
    }
  }
  return { ok: false, errors };
};
