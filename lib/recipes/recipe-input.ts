import { z } from 'zod';
import { routing } from '@/i18n/routing';

/** Upper bounds, so one request cannot store an unbounded amount of text. */
export const MAX_NAME_LENGTH = 200;
export const MAX_INGREDIENTS = 100;
export const MAX_INGREDIENT_LENGTH = 300;
export const MAX_STEPS = 100;
export const MAX_STEP_LENGTH = 2000;
/** One week, in minutes. */
export const MAX_MINUTES = 10_080;
export const MAX_SERVINGS = 1000;

const minutes = z.number().int().min(0).max(MAX_MINUTES).nullable();

/** What the recipe form is allowed to submit. */
export const recipeInputSchema = z.object({
  name: z.string().trim().min(1).max(MAX_NAME_LENGTH),
  language: z.enum(routing.locales),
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
});

/** A validated recipe, ready to store. */
export type RecipeInput = z.infer<typeof recipeInputSchema>;

/** The form fields that can show an error. */
export type RecipeField = keyof RecipeInput;

/** Why a field was rejected; the form turns this into a translated message. */
export type FieldError = 'required' | 'tooLong' | 'invalid';

export type RecipeFormErrors = Partial<Record<RecipeField, FieldError>>;

/** The raw text of the form, kept to fill the form again after an error. */
export interface RecipeFormValues {
  name: string;
  language: string;
  ingredients: string[];
  steps: string[];
  prepMinutes: string;
  cookMinutes: string;
  servings: string;
}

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
  ingredients: rows(data, 'ingredients'),
  steps: rows(data, 'steps'),
  prepMinutes: text(data, 'prepMinutes'),
  cookMinutes: text(data, 'cookMinutes'),
  servings: text(data, 'servings'),
});

/** Empty text is "not given"; anything else must be a whole number. */
const toNumber = (value: string) =>
  value.trim() === '' ? null : Number(value);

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
    prepMinutes: toNumber(values.prepMinutes),
    cookMinutes: toNumber(values.cookMinutes),
    servings: toNumber(values.servings),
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
