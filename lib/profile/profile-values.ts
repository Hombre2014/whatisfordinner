/** What the profile form holds, as text. Client-safe. */
import type { AppLocale } from '@/i18n/routing';
import {
  NUMBER_LIMITS,
  type IngredientListField,
  type NumberField,
} from './options';

export type ChoiceListField =
  'diets' | 'allergies' | 'avoidedMethods' | 'preferredMethods';

export type ChoiceField = 'spiceLevel' | 'skillLevel' | 'unitSystem';

export type ProfileFormValues = Record<
  ChoiceListField | IngredientListField,
  string[]
> &
  Record<ChoiceField | NumberField | 'likedCuisines', string> & {
    /** As submitted, so possibly not a supported locale. */
    language: string;
  };

export type ProfileField = keyof ProfileFormValues;

/**
 * Why a field was refused: a bad value, a choice that contradicts another
 * field, or a preparation time longer than the total time.
 */
export type ProfileFieldError = 'invalid' | 'conflict' | 'prepOverTotal';

export type ProfileFormState = {
  /** Changes on every submit, so the fields can be remounted. */
  attempt: number;
  errors: Partial<Record<ProfileField, ProfileFieldError>>;
  saveFailed: boolean;
  saved: boolean;
  /** What was submitted; `null` before the first try. */
  values: ProfileFormValues | null;
};

export const EMPTY_PROFILE_FORM_STATE: ProfileFormState = {
  attempt: 0,
  errors: {},
  saveFailed: false,
  saved: false,
  values: null,
};

export const NUMBER_FIELDS = Object.keys(NUMBER_LIMITS) as NumberField[];

export const emptyProfileValues = (language: AppLocale): ProfileFormValues => ({
  diets: [],
  allergies: [],
  likedIngredientIds: [],
  dislikedIngredientIds: [],
  excludedIngredientIds: [],
  likedCuisines: '',
  avoidedMethods: [],
  preferredMethods: [],
  spiceLevel: '',
  skillLevel: '',
  unitSystem: '',
  maxPrepMinutes: '',
  maxTotalMinutes: '',
  householdSize: '',
  defaultServings: '',
  calorieGoal: '',
  proteinGoalG: '',
  carbGoalG: '',
  fatGoalG: '',
  language,
});
