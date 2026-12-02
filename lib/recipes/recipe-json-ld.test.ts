import { describe, expect, it } from 'vitest';
import type { RecipeInput } from './recipe-input';
import {
  buildRecipeJsonLd,
  getTotalMinutes,
  minutesToDuration,
  readRecipeDetails,
} from './recipe-json-ld';

const input: RecipeInput = {
  name: 'Tomato soup',
  language: 'bg',
  ingredients: ['4 tomatoes', '1 onion'],
  steps: ['Chop.', 'Simmer.'],
  prepMinutes: 10,
  cookMinutes: 80,
  servings: 4,
};

describe('minutesToDuration', () => {
  it.each([
    [0, 'PT0M'],
    [5, 'PT5M'],
    [60, 'PT1H'],
    [90, 'PT1H30M'],
    [125, 'PT2H5M'],
  ])('%i minutes is %s', (minutes, duration) => {
    expect(minutesToDuration(minutes)).toBe(duration);
  });
});

describe('getTotalMinutes', () => {
  it('adds prep and cook time', () => {
    expect(getTotalMinutes(10, 20)).toBe(30);
  });

  it('uses the one that is given', () => {
    expect(getTotalMinutes(10, null)).toBe(10);
    expect(getTotalMinutes(null, 20)).toBe(20);
  });

  it('is null when neither is given', () => {
    expect(getTotalMinutes(null, null)).toBeNull();
  });
});

describe('buildRecipeJsonLd', () => {
  it('builds a schema.org Recipe', () => {
    expect(buildRecipeJsonLd(input)).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Recipe',
      name: 'Tomato soup',
      inLanguage: 'bg',
      recipeIngredient: ['4 tomatoes', '1 onion'],
      recipeInstructions: [
        { '@type': 'HowToStep', text: 'Chop.' },
        { '@type': 'HowToStep', text: 'Simmer.' },
      ],
      prepTime: 'PT10M',
      cookTime: 'PT1H20M',
      totalTime: 'PT1H30M',
      recipeYield: '4',
    });
  });

  it('leaves out the times and the yield that were not given', () => {
    const json = buildRecipeJsonLd({
      ...input,
      prepMinutes: null,
      cookMinutes: null,
      servings: null,
    });

    expect(json.prepTime).toBeUndefined();
    expect(json.cookTime).toBeUndefined();
    expect(json.totalTime).toBeUndefined();
    expect(json.recipeYield).toBeUndefined();
  });
});

describe('readRecipeDetails', () => {
  it('reads what buildRecipeJsonLd wrote', () => {
    expect(readRecipeDetails(buildRecipeJsonLd(input))).toEqual({
      steps: ['Chop.', 'Simmer.'],
      servings: '4',
    });
  });

  it('accepts plain-string instructions and a numeric yield', () => {
    expect(
      readRecipeDetails({ recipeInstructions: ['Mix.', ' '], recipeYield: 6 })
    ).toEqual({ steps: ['Mix.'], servings: '6' });
  });

  it('does not trust the stored data', () => {
    expect(readRecipeDetails(null)).toEqual({ steps: [], servings: null });
    expect(readRecipeDetails('text')).toEqual({ steps: [], servings: null });
    expect(
      readRecipeDetails({ recipeInstructions: 'one string', recipeYield: {} })
    ).toEqual({ steps: [], servings: null });
    expect(readRecipeDetails({})).toEqual({ steps: [], servings: null });
  });
});
