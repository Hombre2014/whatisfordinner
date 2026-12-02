import type { HowToStep, Recipe, WithContext } from 'schema-dts';
import { z } from 'zod';
import type { RecipeInput } from './recipe-input';

/** `90` becomes `PT1H30M`, the ISO 8601 duration schema.org expects. */
export const minutesToDuration = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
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

/** Builds the schema.org `Recipe` stored in `recipes.data`. */
export const buildRecipeJsonLd = (input: RecipeInput): WithContext<Recipe> => {
  const total = getTotalMinutes(input.prepMinutes, input.cookMinutes);
  const duration = (value: number | null) =>
    value === null ? undefined : minutesToDuration(value);

  return {
    '@context': 'https://schema.org',
    '@type': 'Recipe',
    name: input.name,
    inLanguage: input.language,
    recipeIngredient: input.ingredients,
    recipeInstructions: input.steps.map((text): HowToStep => ({
      '@type': 'HowToStep',
      text,
    })),
    prepTime: duration(input.prepMinutes),
    cookTime: duration(input.cookMinutes),
    totalTime: duration(total),
    recipeYield: input.servings === null ? undefined : String(input.servings),
  };
};

const instructionSchema = z.union([z.string(), z.object({ text: z.string() })]);

const detailsSchema = z.object({
  recipeInstructions: z.array(instructionSchema).catch([]),
  recipeYield: z.union([z.string(), z.number()]).nullish().catch(null),
});

/** What the detail page reads from the stored JSON-LD. */
export interface RecipeDetails {
  steps: string[];
  servings: string | null;
}

/**
 * Reads the steps and the yield from stored JSON-LD. The stored data is
 * validated, not trusted: other tools and later importers write the same
 * column, and instructions can be plain strings or `HowToStep` objects.
 */
export const readRecipeDetails = (data: unknown): RecipeDetails => {
  const parsed = detailsSchema.safeParse(data);
  if (!parsed.success) return { steps: [], servings: null };

  const servings = parsed.data.recipeYield;
  return {
    steps: parsed.data.recipeInstructions
      .map(item => (typeof item === 'string' ? item : item.text))
      .filter(step => step.trim() !== ''),
    servings:
      servings === null || servings === undefined ? null : String(servings),
  };
};
