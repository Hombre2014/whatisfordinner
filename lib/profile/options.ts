/**
 * The choices and limits of the profile. Client-safe. The keys are stored in
 * the database, so they must not be renamed.
 */
import { DIETS } from '@/lib/recipes/recipe-input';

/** Diets people follow that schema.org has no name for. */
const EXTRA_DIETS = [
  'PescatarianDiet',
  'DairyFreeDiet',
  'LowCarbDiet',
] as const;

export const PROFILE_DIETS = [...DIETS, ...EXTRA_DIETS] as const;
export type ProfileDiet = (typeof PROFILE_DIETS)[number];

/** The 14 allergens that EU law requires food to declare. */
export const ALLERGENS = [
  'gluten',
  'crustaceans',
  'eggs',
  'fish',
  'peanuts',
  'soy',
  'milk',
  'treeNuts',
  'celery',
  'mustard',
  'sesame',
  'sulphites',
  'lupin',
  'molluscs',
] as const;
export type Allergen = (typeof ALLERGENS)[number];

export const COOKING_METHODS = [
  'fried',
  'deepFried',
  'baked',
  'grilled',
  'boiled',
  'steamed',
  'stirFried',
  'slowCooked',
  'pressureCooked',
  'raw',
] as const;
export type CookingMethod = (typeof COOKING_METHODS)[number];

export const SPICE_LEVELS = ['none', 'mild', 'medium', 'hot'] as const;
export type SpiceLevel = (typeof SPICE_LEVELS)[number];

export const SKILL_LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
export type SkillLevel = (typeof SKILL_LEVELS)[number];

export const UNIT_SYSTEMS = ['metric', 'imperial'] as const;
export type UnitSystem = (typeof UNIT_SYSTEMS)[number];

/** The whole numbers of the profile, with the range each one accepts. */
export const NUMBER_LIMITS = {
  maxPrepMinutes: { min: 1, max: 10_080 },
  maxTotalMinutes: { min: 1, max: 10_080 },
  householdSize: { min: 1, max: 50 },
  defaultServings: { min: 1, max: 100 },
  calorieGoal: { min: 1, max: 20_000 },
  proteinGoalG: { min: 0, max: 2000 },
  carbGoalG: { min: 0, max: 2000 },
  fatGoalG: { min: 0, max: 2000 },
} as const;
export type NumberField = keyof typeof NUMBER_LIMITS;

export const INGREDIENT_LIST_FIELDS = [
  'likedIngredientIds',
  'dislikedIngredientIds',
  'excludedIngredientIds',
] as const;
export type IngredientListField = (typeof INGREDIENT_LIST_FIELDS)[number];

/** The most ingredients in one list, and the most liked cuisines. */
export const MAX_LIST_INGREDIENTS = 100;
export const MAX_LIKED_CUISINES = 20;
