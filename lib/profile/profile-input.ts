/** Reads and validates the profile form. */
import { z } from 'zod';
import { routing } from '@/i18n/routing';
import { MAX_LABEL_LENGTH } from '@/lib/recipes/recipe-input';
import { readFormLocale } from '@/lib/recipes/form-locale';
import {
  ALLERGENS,
  COOKING_METHODS,
  INGREDIENT_LIST_FIELDS,
  MAX_LIKED_CUISINES,
  MAX_LIST_INGREDIENTS,
  NUMBER_LIMITS,
  PROFILE_DIETS,
  SKILL_LEVELS,
  SPICE_LEVELS,
  UNIT_SYSTEMS,
  type NumberField,
} from './options';
import {
  emptyProfileValues,
  NUMBER_FIELDS,
  type ChoiceField,
  type ChoiceListField,
  type ProfileField,
  type ProfileFieldError,
  type ProfileFormValues,
} from './profile-values';

const CHOICE_LISTS: ChoiceListField[] = [
  'diets',
  'allergies',
  'avoidedMethods',
  'preferredMethods',
];
const CHOICES: ChoiceField[] = ['spiceLevel', 'skillLevel', 'unitSystem'];

const textOf = (value: FormDataEntryValue | null): string =>
  typeof value === 'string' ? value.trim() : '';

const unique = (items: string[]) => [...new Set(items)].filter(Boolean);

/**
 * Fields sent as something other than text, such as a file. They are refused:
 * read as empty, they would clear what is stored.
 */
export const findNonTextFields = (
  formData: FormData
): Partial<Record<ProfileField, ProfileFieldError>> =>
  Object.fromEntries(
    Object.keys(emptyProfileValues(routing.defaultLocale))
      .filter(
        field => !z.array(z.string()).safeParse(formData.getAll(field)).success
      )
      .map(field => [field, 'invalid'])
  );

/** The submitted values as text, each list without repeats. */
export const readProfileForm = (formData: FormData): ProfileFormValues => {
  const values = emptyProfileValues(readFormLocale(formData));
  for (const field of CHOICE_LISTS) {
    values[field] = unique(formData.getAll(field).map(textOf));
  }
  for (const field of INGREDIENT_LIST_FIELDS) {
    // A UUID in capitals names the same ingredient, so compare in one case.
    values[field] = unique(
      formData.getAll(field).map(value => textOf(value).toLowerCase())
    );
  }
  for (const field of [...CHOICES, ...NUMBER_FIELDS]) {
    values[field] = textOf(formData.get(field));
  }
  values.likedCuisines = textOf(formData.get('likedCuisines'));
  // Only an absent field keeps the page language; a bad one is refused.
  if (formData.has('language')) {
    values.language = textOf(formData.get('language'));
  }
  return values;
};

const list = <T extends z.ZodType>(item: T, max: number) =>
  z.array(item).max(max);
const choices = <const T extends readonly [string, ...string[]]>(keys: T) =>
  list(z.enum(keys), keys.length);
const choice = <const T extends readonly [string, ...string[]]>(keys: T) =>
  z.union([z.literal('').transform(() => null), z.enum(keys)]);
const wholeNumber = (field: NumberField) => {
  const { min, max } = NUMBER_LIMITS[field];
  return z.union([
    z.literal('').transform(() => null),
    z
      .string()
      .regex(/^\d{1,6}$/)
      .transform(Number)
      .pipe(z.number().min(min).max(max)),
  ]);
};
const ingredientIds = list(z.uuid(), MAX_LIST_INGREDIENTS);

const profileSchema = z.object({
  diets: choices(PROFILE_DIETS),
  allergies: choices(ALLERGENS),
  likedIngredientIds: ingredientIds,
  dislikedIngredientIds: ingredientIds,
  excludedIngredientIds: ingredientIds,
  likedCuisines: z
    .string()
    .transform(text => [
      ...new Set(
        text
          .split(',')
          .map(part => part.trim())
          .filter(Boolean)
      ),
    ])
    .pipe(list(z.string().max(MAX_LABEL_LENGTH), MAX_LIKED_CUISINES)),
  avoidedMethods: choices(COOKING_METHODS),
  preferredMethods: choices(COOKING_METHODS),
  spiceLevel: choice(SPICE_LEVELS),
  skillLevel: choice(SKILL_LEVELS),
  unitSystem: choice(UNIT_SYSTEMS),
  maxPrepMinutes: wholeNumber('maxPrepMinutes'),
  maxTotalMinutes: wholeNumber('maxTotalMinutes'),
  householdSize: wholeNumber('householdSize'),
  defaultServings: wholeNumber('defaultServings'),
  calorieGoal: wholeNumber('calorieGoal'),
  proteinGoalG: wholeNumber('proteinGoalG'),
  carbGoalG: wholeNumber('carbGoalG'),
  fatGoalG: wholeNumber('fatGoalG'),
  language: z.enum(routing.locales),
});

export type ProfileInput = z.infer<typeof profileSchema>;

export type ProfileValidation =
  | { ok: true; data: ProfileInput }
  | { ok: false; errors: Partial<Record<ProfileField, ProfileFieldError>> };

const overlap = (a: readonly string[], b: readonly string[]) =>
  a.some(item => b.includes(item));

/** Choices that contradict each other, which no single field can show. */
const contradictions = (data: ProfileInput) => {
  const errors: Partial<Record<ProfileField, ProfileFieldError>> = {};
  if (
    overlap(data.likedIngredientIds, data.dislikedIngredientIds) ||
    overlap(data.likedIngredientIds, data.excludedIngredientIds)
  ) {
    errors.likedIngredientIds = 'conflict';
  }
  if (overlap(data.preferredMethods, data.avoidedMethods)) {
    errors.preferredMethods = 'conflict';
  }
  const { maxPrepMinutes, maxTotalMinutes } = data;
  if (
    maxPrepMinutes !== null &&
    maxTotalMinutes !== null &&
    maxPrepMinutes > maxTotalMinutes
  ) {
    errors.maxPrepMinutes = 'prepOverTotal';
  }
  return errors;
};

export const validateProfile = (
  values: ProfileFormValues
): ProfileValidation => {
  const parsed = profileSchema.safeParse(values);
  if (!parsed.success) {
    return {
      ok: false,
      errors: Object.fromEntries(
        parsed.error.issues.map(issue => [issue.path[0], 'invalid'])
      ),
    };
  }
  const errors = contradictions(parsed.data);
  return Object.keys(errors).length > 0
    ? { ok: false, errors }
    : { ok: true, data: parsed.data };
};
