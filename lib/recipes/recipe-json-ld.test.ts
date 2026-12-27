import { describe, expect, it } from 'vitest';
import { makeRecipeInput } from '@/__tests__/recipe-fixtures';
import {
  buildRecipeJsonLd,
  getTotalMinutes,
  mergeRecipeJsonLd,
  minutesToDuration,
  readRecipeDetails,
} from './recipe-json-ld';

const input = makeRecipeInput({
  language: 'bg',
  steps: ['Chop.', 'Simmer.'],
  cookMinutes: 80,
});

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

const full = makeRecipeInput({
  description: 'A simple soup.',
  category: 'Dinner',
  cuisine: 'Bulgarian',
  keywords: ['soup', 'easy'],
  diets: ['VeganDiet', 'GlutenFreeDiet'],
  calories: 250,
  protein: 12.5,
  sodium: 300,
  sourceUrl: 'https://example.com/soup',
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

  it('leaves out everything optional that was not given', () => {
    const json = buildRecipeJsonLd(input);

    for (const key of [
      'description',
      'recipeCategory',
      'recipeCuisine',
      'keywords',
      'suitableForDiet',
      'nutrition',
      'isBasedOn',
    ]) {
      expect(json).not.toHaveProperty(key, expect.anything());
    }
  });

  it('writes the optional facts the schema.org way', () => {
    expect(buildRecipeJsonLd(full)).toMatchObject({
      description: 'A simple soup.',
      recipeCategory: 'Dinner',
      recipeCuisine: 'Bulgarian',
      keywords: 'soup, easy',
      suitableForDiet: [
        'https://schema.org/VeganDiet',
        'https://schema.org/GlutenFreeDiet',
      ],
      nutrition: {
        '@type': 'NutritionInformation',
        calories: '250 calories',
        proteinContent: '12.5 g',
        sodiumContent: '300 mg',
      },
      isBasedOn: 'https://example.com/soup',
    });
  });

  it('only writes the nutrition facts that were given', () => {
    const { nutrition } = buildRecipeJsonLd(full) as unknown as {
      nutrition: Record<string, string>;
    };

    expect(Object.keys(nutrition).sort()).toEqual([
      '@type',
      'calories',
      'proteinContent',
      'sodiumContent',
    ]);
  });
});

describe('mergeRecipeJsonLd', () => {
  const built = buildRecipeJsonLd(input);

  it('keeps stored fields the form does not manage', () => {
    const merged = mergeRecipeJsonLd(
      { image: 'https://example.com/a.jpg', name: 'Old name' },
      built
    );

    expect(merged).toMatchObject({
      image: 'https://example.com/a.jpg',
      name: 'Tomato soup',
    });
  });

  it('lets the new values win and drops what was cleared', () => {
    const merged = mergeRecipeJsonLd(
      { description: 'Old', recipeCategory: 'Dinner', prepTime: 'PT99M' },
      built
    );

    // `undefined` is left out when the JSON is stored.
    const stored = JSON.parse(JSON.stringify(merged));
    expect(stored).not.toHaveProperty('description');
    expect(stored).not.toHaveProperty('recipeCategory');
    expect(stored.prepTime).toBe('PT10M');
  });

  it.each([null, undefined, 'text', 5, ['a']])(
    'uses the new data when the stored data is %j',
    stored => {
      expect(mergeRecipeJsonLd(stored, built)).toEqual(built);
    }
  );
});

describe('readRecipeDetails', () => {
  const empty = {
    description: null,
    category: null,
    cuisine: null,
    keywords: [],
    diets: [],
    equipment: [],
    nutrition: {
      calories: null,
      protein: null,
      carbohydrates: null,
      fat: null,
      saturatedFat: null,
      fiber: null,
      sugar: null,
      sodium: null,
    },
    sourceUrl: null,
  };

  it('reads what buildRecipeJsonLd wrote', () => {
    expect(readRecipeDetails(buildRecipeJsonLd(input))).toEqual({
      ...empty,
      steps: ['Chop.', 'Simmer.'],
      servings: '4',
    });
  });

  it('reads the optional facts back', () => {
    expect(readRecipeDetails(buildRecipeJsonLd(full))).toMatchObject({
      description: 'A simple soup.',
      category: 'Dinner',
      cuisine: 'Bulgarian',
      keywords: ['soup', 'easy'],
      diets: ['VeganDiet', 'GlutenFreeDiet'],
      equipment: [],
      nutrition: { calories: 250, protein: 12.5, sodium: 300, fat: null },
      sourceUrl: 'https://example.com/soup',
    });
  });

  it('accepts plain-string instructions and a numeric yield', () => {
    expect(
      readRecipeDetails({ recipeInstructions: ['Mix.', ' '], recipeYield: 6 })
    ).toEqual({ ...empty, steps: ['Mix.'], servings: '6' });
  });

  it('accepts lists, bare diet names and numeric nutrition from other tools', () => {
    expect(
      readRecipeDetails({
        keywords: [' quick ', 'quick', ''],
        suitableForDiet: 'VeganDiet',
        nutrition: { calories: 120, proteinContent: 'about 7.5 grams' },
      })
    ).toMatchObject({
      keywords: ['quick'],
      diets: ['VeganDiet'],
      equipment: [],
      nutrition: { calories: 120, protein: 7.5 },
    });
  });

  it('keeps only the diets it knows, in the usual order', () => {
    expect(
      readRecipeDetails({
        suitableForDiet: [
          'https://schema.org/KosherDiet',
          'https://schema.org/VeganDiet',
          'https://schema.org/NoSuchDiet',
        ],
      }).diets
    ).toEqual(['VeganDiet', 'KosherDiet']);
  });

  it('drops a link that is not a web link', () => {
    expect(
      readRecipeDetails({ isBasedOn: 'javascript:alert(1)' }).sourceUrl
    ).toBeNull();
    expect(readRecipeDetails({ isBasedOn: 'not a link' }).sourceUrl).toBeNull();
    expect(readRecipeDetails({ isBasedOn: 'https://%' }).sourceUrl).toBeNull();
    expect(readRecipeDetails({ isBasedOn: 'http://' }).sourceUrl).toBeNull();
    expect(
      readRecipeDetails({ isBasedOn: ' http://example.com ' }).sourceUrl
    ).toBe('http://example.com');
  });

  it('ignores negative or non-finite nutrition numbers', () => {
    expect(
      readRecipeDetails({ nutrition: { calories: -5, fatContent: 'lots' } })
        .nutrition
    ).toMatchObject({ calories: null, fat: null });
    expect(
      readRecipeDetails({
        nutrition: { proteinContent: '-5 g', fatContent: '-1e3 g' },
      }).nutrition
    ).toMatchObject({ protein: null, fat: null });
  });

  it('reads the whole number, including an exponent', () => {
    const tiny = buildRecipeJsonLd(
      makeRecipeInput({ protein: 0.0000001, sodium: 1.5e21 })
    );

    // The builder writes small and huge numbers in exponent form...
    expect(tiny.nutrition).toMatchObject({
      proteinContent: '1e-7 g',
      sodiumContent: '1.5e+21 mg',
    });
    // ...so reading them back must not stop at the first digits.
    expect(readRecipeDetails(tiny).nutrition).toMatchObject({
      protein: 0.0000001,
      sodium: 1.5e21,
    });
    expect(
      readRecipeDetails({
        nutrition: { fatContent: '12.5 g', sugarContent: '.5 g' },
      }).nutrition
    ).toMatchObject({ fat: 12.5, sugar: 0.5 });
  });

  it('does not trust the stored data', () => {
    expect(readRecipeDetails(null)).toEqual({
      ...empty,
      steps: [],
      servings: null,
    });
    expect(readRecipeDetails('text')).toEqual({
      ...empty,
      steps: [],
      servings: null,
    });
    expect(
      readRecipeDetails({
        recipeInstructions: 'one string',
        recipeYield: {},
        description: 5,
        keywords: { a: 1 },
        nutrition: 'many',
        isBasedOn: ['x'],
      })
    ).toEqual({ ...empty, steps: [], servings: null });
    expect(readRecipeDetails({})).toEqual({
      ...empty,
      steps: [],
      servings: null,
    });
  });
});

describe('equipment in the JSON-LD', () => {
  it('is written as `tool` and read back, unknown tools left out', async () => {
    const { buildRecipeJsonLd, readRecipeDetails } =
      await import('./recipe-json-ld');
    const { makeRecipeInput } = await import('@/__tests__/recipe-fixtures');

    const json = buildRecipeJsonLd(
      makeRecipeInput({ equipment: ['oven', 'mixer'] })
    );

    expect(json).toMatchObject({ tool: ['oven', 'mixer'] });
    expect(
      readRecipeDetails({ ...json, tool: ['mixer', 'anvil', 'oven'] }).equipment
    ).toEqual(['oven', 'mixer']);
  });
});
