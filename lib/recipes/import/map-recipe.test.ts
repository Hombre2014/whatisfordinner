import { describe, expect, it } from 'vitest';
import { mapRecipe, parseDuration, type MapContext } from './map-recipe';

const context: MapContext = {
  pageUrl: 'https://example.com/recipes/soup',
  pageLanguage: null,
  uiLocale: 'en',
  sourceUrl: 'https://example.com/recipes/soup',
};

const FULL = {
  '@type': 'Recipe',
  name: 'Tomato soup',
  description: '<p>A <b>simple</b> soup &amp; more.</p>',
  inLanguage: 'en-US',
  recipeCategory: ['Dinner', 'Soup'],
  recipeCuisine: 'Italian',
  keywords: 'soup, tomato, Soup, quick',
  suitableForDiet: [
    'https://schema.org/VeganDiet',
    'http://schema.org/GlutenFreeDiet',
  ],
  recipeIngredient: ['4 tomatoes', ' 1 onion ', ''],
  recipeInstructions: [
    { '@type': 'HowToStep', text: 'Chop.' },
    { '@type': 'HowToStep', text: 'Simmer.' },
  ],
  prepTime: 'PT10M',
  cookTime: 'PT1H5M',
  totalTime: 'PT1H15M',
  recipeYield: ['4', '4 servings'],
  image: ['/photos/soup.jpg', 'https://cdn.example.com/other.jpg'],
  nutrition: {
    '@type': 'NutritionInformation',
    calories: '250 calories',
    proteinContent: '12 g',
    carbohydrateContent: '30.5 g',
    fatContent: '8 g',
    saturatedFatContent: '2 g',
    fiberContent: '4 g',
    sugarContent: '9 g',
    sodiumContent: '600 mg',
  },
};

const map = (node: Record<string, unknown>, ctx: Partial<MapContext> = {}) =>
  mapRecipe(node, { ...context, ...ctx });

const mapped = (
  node: Record<string, unknown>,
  ctx: Partial<MapContext> = {}
) => {
  const result = map(node, ctx);
  if (!result.ok) throw new Error('expected a recipe');
  return result;
};

describe('parseDuration', () => {
  it.each([
    ['PT15M', 15],
    ['PT1H', 60],
    ['PT1H30M', 90],
    ['pt1h30m', 90],
    ['PT90M', 90],
    ['P1D', 1440],
    ['P1DT2H', 1560],
    ['P1W', 10080],
    ['PT0.5H', 30],
    ['PT1,5H', 90],
    ['PT30S', 1],
    ['PT90S', 2],
    ['  PT5M  ', 5],
  ])('reads %s as %i minutes', (text, minutes) => {
    expect(parseDuration(text)).toBe(minutes);
  });

  it.each([
    'PT0M',
    'P0D',
    'P2W',
    'PT999999H',
    '',
    '15 minutes',
    'PT',
    'P',
    'T15M',
    'PTM',
    null,
    undefined,
    {},
    [],
  ])('gives null for %j', value => {
    expect(parseDuration(value)).toBeNull();
  });

  it('reads a number as text', () => {
    expect(parseDuration(15)).toBeNull();
  });
});

describe('mapRecipe: a full recipe', () => {
  it('maps every field', () => {
    const { input, imageUrl } = mapped(FULL);

    expect(input).toEqual({
      name: 'Tomato soup',
      language: 'en',
      description: 'A simple soup & more.',
      category: 'Dinner',
      cuisine: 'Italian',
      keywords: ['soup', 'tomato', 'quick'],
      diets: ['VeganDiet', 'GlutenFreeDiet'],
      equipment: [],
      ingredients: ['4 tomatoes', '1 onion'],
      steps: ['Chop.', 'Simmer.'],
      prepMinutes: 10,
      cookMinutes: 65,
      servings: 4,
      calories: 250,
      protein: 12,
      carbohydrates: 30.5,
      fat: 8,
      saturatedFat: 2,
      fiber: 4,
      sugar: 9,
      sodium: 600,
      sourceUrl: 'https://example.com/recipes/soup',
    });
    expect(imageUrl).toBe('https://example.com/photos/soup.jpg');
  });

  it('works with only the required parts', () => {
    const { input, imageUrl } = mapped({
      name: 'Toast',
      recipeIngredient: ['bread'],
      recipeInstructions: 'Toast it.',
    });

    expect(input).toMatchObject({
      name: 'Toast',
      description: '',
      category: '',
      cuisine: '',
      keywords: [],
      diets: [],
      prepMinutes: null,
      cookMinutes: null,
      servings: null,
      calories: null,
      sodium: null,
    });
    expect(imageUrl).toBeNull();
  });
});

describe('mapRecipe: the name', () => {
  const name = (value: unknown) => mapped({ ...FULL, name: value }).input?.name;

  it.each([
    [['Soup'], 'Soup'],
    [['', ' <br> ', 'Soup', 'Stew'], 'Soup'],
    [['Mac &amp; <i>cheese</i>'], 'Mac & cheese'],
    ['Soup', 'Soup'],
    [5, '5'],
  ])('reads %j as %j', (value, expected) => {
    expect(name(value)).toBe(expected);
  });

  it('cuts a long name from a list to the limit', () => {
    expect(name(['n'.repeat(500)])?.length).toBeLessThanOrEqual(200);
  });
});

describe('mapRecipe: what is refused', () => {
  it.each([
    ['no name', { ...FULL, name: undefined }],
    ['a blank name', { ...FULL, name: '  <br> ' }],
    ['a list of blank names', { ...FULL, name: ['', ' <br> '] }],
    ['an empty list of names', { ...FULL, name: [] }],
    ['no ingredients', { ...FULL, recipeIngredient: undefined }],
    ['only blank ingredients', { ...FULL, recipeIngredient: ['', ' '] }],
    ['no steps', { ...FULL, recipeInstructions: undefined }],
    ['an unreadable step list', { ...FULL, recipeInstructions: [1, null, {}] }],
    [
      'too many ingredients',
      {
        ...FULL,
        recipeIngredient: Array.from({ length: 101 }, (_, i) => `x${i}`),
      },
    ],
    [
      'too many steps',
      {
        ...FULL,
        recipeInstructions: Array.from({ length: 101 }, (_, i) => `s${i}`),
      },
    ],
  ])('says invalidRecipe for %s', (_label, node) => {
    expect(map(node)).toEqual({ ok: false, error: 'invalidRecipe' });
  });
});

describe('mapRecipe: text', () => {
  it('cuts long texts to what the form allows', () => {
    const { input } = mapped({
      ...FULL,
      name: 'n'.repeat(500),
      description: 'd'.repeat(5000),
      recipeIngredient: ['i'.repeat(1000)],
      recipeInstructions: ['s'.repeat(5000)],
      recipeCategory: 'c'.repeat(300),
    });

    expect(input.name).toHaveLength(200);
    expect(input.description).toHaveLength(2000);
    expect(input.ingredients[0]).toHaveLength(300);
    expect(input.steps[0]).toHaveLength(2000);
    expect(input.category).toHaveLength(100);
    expect(input.name.endsWith('…')).toBe(true);
  });

  it('removes tags and decodes entities everywhere', () => {
    const { input } = mapped({
      name: 'Mac &amp; <i>cheese</i>',
      recipeIngredient: ['2 cups <a href="x">macaroni</a>'],
      recipeInstructions: ['Boil &amp; drain.'],
    });

    expect(input.name).toBe('Mac & cheese');
    expect(input.ingredients).toEqual(['2 cups macaroni']);
    expect(input.steps).toEqual(['Boil & drain.']);
  });

  it('keeps paragraphs of the description on separate lines', () => {
    const { input } = mapped({
      ...FULL,
      description: '<p>One.</p><p>Two.</p>',
    });
    expect(input.description).toBe('One.\nTwo.');
  });

  it('accepts numbers where text is expected', () => {
    const { input } = mapped({
      name: 'Soup',
      recipeIngredient: [1, 'water'],
      recipeInstructions: ['Go.'],
    });
    expect(input.ingredients).toEqual(['1', 'water']);
  });

  it('accepts a single ingredient written as text', () => {
    const { input } = mapped({
      name: 'Soup',
      recipeIngredient: 'water',
      recipeInstructions: ['Go.'],
    });
    expect(input.ingredients).toEqual(['water']);
  });

  it('accepts the old `ingredients` field', () => {
    const { input } = mapped({
      name: 'Soup',
      ingredients: ['water'],
      recipeInstructions: ['Go.'],
    });
    expect(input.ingredients).toEqual(['water']);
  });

  it('uses the first description of a list', () => {
    expect(
      mapped({ ...FULL, description: ['First', 'Second'] }).input.description
    ).toBe('First');
  });
});

describe('mapRecipe: steps', () => {
  const steps = (instructions: unknown) =>
    mapped({ ...FULL, recipeInstructions: instructions }).input.steps;

  it('reads a single text with line breaks', () => {
    expect(steps('Chop.\nSimmer.\r\n\r\nServe.')).toEqual([
      'Chop.',
      'Simmer.',
      'Serve.',
    ]);
  });

  it('reads a text with HTML list items', () => {
    expect(steps('<ol><li>Chop.</li><li>Simmer.</li></ol>')).toEqual([
      'Chop.',
      'Simmer.',
    ]);
  });

  it('reads a list of texts', () => {
    expect(steps(['Chop.', 'Simmer.'])).toEqual(['Chop.', 'Simmer.']);
  });

  it('reads steps with only a name', () => {
    expect(steps([{ '@type': 'HowToStep', name: 'Chop.' }])).toEqual(['Chop.']);
  });

  it('prefers the text of a step to its name', () => {
    expect(
      steps([{ '@type': 'HowToStep', name: 'Prep', text: 'Chop the onion.' }])
    ).toEqual(['Chop the onion.']);
  });

  it('reads sections and puts the section name in front of its first step', () => {
    expect(
      steps([
        {
          '@type': 'HowToSection',
          name: 'Sauce',
          itemListElement: [
            { '@type': 'HowToStep', text: 'Melt butter.' },
            { '@type': 'HowToStep', text: 'Add flour.' },
          ],
        },
        { '@type': 'HowToStep', text: 'Serve.' },
      ])
    ).toEqual(['Sauce: Melt butter.', 'Add flour.', 'Serve.']);
  });

  it('does not use the name of an item list that is not a section', () => {
    expect(
      steps([
        {
          '@type': 'ItemList',
          name: 'Steps',
          itemListElement: [{ text: 'Go.' }],
        },
      ])
    ).toEqual(['Go.']);
  });

  it('ignores a section without steps', () => {
    expect(
      steps([
        { '@type': 'HowToSection', name: 'Empty', itemListElement: [] },
        'Go.',
      ])
    ).toEqual(['Go.']);
  });

  const nest = (inner: unknown, levels: number) => {
    let value = inner;
    for (let level = 0; level < levels; level++) {
      value = [{ '@type': 'HowToSection', name: 'S', itemListElement: value }];
    }
    return value;
  };
  const refused = (instructions: unknown) =>
    mapRecipe({ ...FULL, recipeInstructions: instructions }, context);

  it('reads nesting up to the limit', () => {
    expect(steps(nest(['Bake.'], 4))).toEqual(['S: S: S: S: Bake.']);
  });

  it('refuses a recipe whose deeper steps would be dropped', () => {
    // "Prepare." is shallow and "Bake." is too deep: saving only "Prepare."
    // would be a recipe with half of its steps.
    expect(refused(['Prepare.', ...(nest(['Bake.'], 5) as unknown[])])).toEqual(
      { ok: false, error: 'invalidRecipe' }
    );
  });

  it.each([
    ['one text with many lines', 'a\n'.repeat(250_000)],
    ['a list of many texts', Array.from({ length: 250_000 }, () => 'a')],
    [
      'one step with many lines',
      [{ '@type': 'HowToStep', text: 'a\n'.repeat(250_000) }],
    ],
    [
      'a section with many steps',
      [
        {
          '@type': 'HowToSection',
          name: 'S',
          itemListElement: [{ text: 'a\n'.repeat(250_000) }],
        },
      ],
    ],
  ])('refuses %s with invalidRecipe instead of throwing', (_name, value) => {
    expect(refused(value)).toEqual({ ok: false, error: 'invalidRecipe' });
  });

  it('stops at very deep nesting', () => {
    let deep: unknown = ['Deep.'];
    for (let level = 0; level < 10; level++) deep = [{ itemListElement: deep }];
    expect(mapRecipe({ ...FULL, recipeInstructions: deep }, context)).toEqual({
      ok: false,
      error: 'invalidRecipe',
    });
  });
});

describe('mapRecipe: times and servings', () => {
  it('stores a total time alone as the cook time', () => {
    const { input } = mapped({
      ...FULL,
      prepTime: undefined,
      cookTime: undefined,
      totalTime: 'PT45M',
    });
    expect(input.prepMinutes).toBeNull();
    expect(input.cookMinutes).toBe(45);
  });

  it('ignores the total when prep or cook is given', () => {
    const { input } = mapped({
      ...FULL,
      prepTime: 'PT10M',
      cookTime: undefined,
      totalTime: 'PT60M',
    });
    expect(input.prepMinutes).toBe(10);
    expect(input.cookMinutes).toBeNull();
  });

  it('drops a time that is too long or unreadable', () => {
    const { input } = mapped({
      ...FULL,
      prepTime: 'P3W',
      cookTime: 'soon',
      totalTime: undefined,
    });
    expect(input.prepMinutes).toBeNull();
    expect(input.cookMinutes).toBeNull();
  });

  it.each([
    [4, 4],
    ['6 servings', 6],
    ['Serves 4-6', 4],
    [['', 'Makes 12 cookies'], 12],
    ['a few', null],
    [0, null],
    [5000, null],
    [undefined, null],
    [{}, null],
  ])('reads the yield %j as %j servings', (yieldValue, servings) => {
    expect(mapped({ ...FULL, recipeYield: yieldValue }).input.servings).toBe(
      servings
    );
  });
});

describe('mapRecipe: labels, keywords and diets', () => {
  it('takes the first category and cuisine of a list', () => {
    const { input } = mapped({
      ...FULL,
      recipeCategory: ['', 'Soup', 'Dinner'],
      recipeCuisine: ['Greek', 'Turkish'],
    });
    expect(input.category).toBe('Soup');
    expect(input.cuisine).toBe('Greek');
  });

  it('reads keywords given as a list without splitting them on commas', () => {
    const { input } = mapped({ ...FULL, keywords: ['easy, quick', 'soup'] });
    expect(input.keywords).toEqual(['easy, quick', 'soup']);
  });

  it('drops keywords that are too long and keeps at most 20', () => {
    const many = Array.from({ length: 30 }, (_, i) => `word${i}`).join(',');
    const { input } = mapped({
      ...FULL,
      keywords: `${'x'.repeat(80)},${many}`,
    });
    expect(input.keywords).toHaveLength(20);
    expect(input.keywords[0]).toBe('word0');
  });

  it('keeps only the diets it knows, in its own order', () => {
    const { input } = mapped({
      ...FULL,
      suitableForDiet: [
        'KosherDiet',
        'https://schema.org/VeganDiet',
        'PaleoDiet',
        5,
      ],
    });
    expect(input.diets).toEqual(['VeganDiet', 'KosherDiet']);
  });

  it('accepts a single diet', () => {
    expect(
      mapped({ ...FULL, suitableForDiet: 'https://schema.org/HalalDiet' }).input
        .diets
    ).toEqual(['HalalDiet']);
  });
});

describe('mapRecipe: nutrition', () => {
  const nutrition = (value: unknown) =>
    mapped({ ...FULL, nutrition: value }).input;

  it('reads numbers given as numbers', () => {
    expect(nutrition({ calories: 300, proteinContent: 5 })).toMatchObject({
      calories: 300,
      protein: 5,
    });
  });

  it('reads decimals with a comma', () => {
    expect(nutrition({ fatContent: '7,5 g' }).fat).toBe(7.5);
  });

  it('turns grams of sodium into milligrams', () => {
    expect(nutrition({ sodiumContent: '1.2 g' }).sodium).toBe(1200);
    expect(nutrition({ sodiumContent: '1200 mg' }).sodium).toBe(1200);
    expect(nutrition({ sodiumContent: '800' }).sodium).toBe(800);
  });

  it.each([
    ['proteinContent', '500 mg', 'protein', 0.5],
    ['proteinContent', '500mg', 'protein', 0.5],
    ['fatContent', '2 kg', 'fat', 2000],
    ['sugarContent', '3000 µg', 'sugar', 0],
    ['fiberContent', '12 grams', 'fiber', 12],
    ['carbohydrateContent', '12g', 'carbohydrates', 12],
    ['carbohydrateContent', '12', 'carbohydrates', 12],
    ['saturatedFatContent', '1,5 G', 'saturatedFat', 1.5],
    ['calories', '250 kcal', 'calories', 250],
    ['calories', '250 calories', 'calories', 250],
    ['calories', '250 Cal', 'calories', 250],
    ['calories', '1046 kJ', 'calories', 250],
    ['calories', 250, 'calories', 250],
    ['sodiumContent', '500 mg', 'sodium', 500],
    ['sodiumContent', '1.2 g', 'sodium', 1200],
    ['sodiumContent', '2000 µg', 'sodium', 2],
  ])(
    'converts %s "%s" into the stored unit',
    (property, written, field, expected) => {
      expect(nutrition({ [property]: written })[field as 'calories']).toBe(
        expected
      );
    }
  );

  it.each([
    ['proteinContent', '5 oz', 'protein'],
    ['proteinContent', '5 %', 'protein'],
    ['proteinContent', '5 per serving', 'protein'],
    ['fatContent', '2 tablespoons', 'fat'],
    ['calories', '100 g', 'calories'],
    ['calories', '5 %', 'calories'],
    ['sodiumContent', '3 oz', 'sodium'],
    ['sodiumContent', '3 kg', 'sodium'],
  ])(
    'leaves out %s "%s": the unit is not known',
    (property, written, field) => {
      expect(
        nutrition({ [property]: written })[field as 'calories']
      ).toBeNull();
    }
  );

  it('drops an impossible sodium amount', () => {
    expect(nutrition({ sodiumContent: '900 g' }).sodium).toBeNull();
  });

  it.each([
    [{ calories: 'a lot' }],
    [{ calories: -5 }],
    [{ calories: 9_999_999 }],
    ['text'],
    [null],
    [[1, 2]],
  ])('gives nothing for %j', value => {
    expect(nutrition(value).calories).toBeNull();
  });
});

describe('mapRecipe: the language', () => {
  const language = (
    node: Record<string, unknown>,
    ctx: Partial<MapContext> = {}
  ) => mapped(node, ctx).input.language;

  it.each([
    ['bg', 'bg'],
    ['bg-BG', 'bg'],
    ['EN_gb', 'en'],
  ])('reads inLanguage %s as %s', (inLanguage, expected) => {
    expect(
      language(
        { ...FULL, inLanguage },
        { uiLocale: expected === 'bg' ? 'en' : 'bg' }
      )
    ).toBe(expected);
  });

  it('reads a language object', () => {
    expect(
      language({
        ...FULL,
        inLanguage: { '@type': 'Language', alternateName: 'bg' },
      })
    ).toBe('bg');
  });

  it('uses the language of the page when the recipe has none', () => {
    expect(
      language({ ...FULL, inLanguage: undefined }, { pageLanguage: 'bg-BG' })
    ).toBe('bg');
  });

  it('uses the language of the screen when neither is one we support', () => {
    expect(
      language(
        { ...FULL, inLanguage: 'de' },
        { pageLanguage: 'fr', uiLocale: 'bg' }
      )
    ).toBe('bg');
    expect(
      language({ ...FULL, inLanguage: undefined }, { uiLocale: 'en' })
    ).toBe('en');
  });
});

describe('mapRecipe: the photo address', () => {
  const image = (value: unknown, ctx: Partial<MapContext> = {}) =>
    mapped({ ...FULL, image: value }, ctx).imageUrl;

  it.each([
    ['https://cdn.example.com/a.jpg', 'https://cdn.example.com/a.jpg'],
    ['/a.jpg', 'https://example.com/a.jpg'],
    ['a.jpg', 'https://example.com/recipes/a.jpg'],
    ['//cdn.example.com/a.jpg', 'https://cdn.example.com/a.jpg'],
    [
      { '@type': 'ImageObject', url: 'https://cdn.example.com/b.jpg' },
      'https://cdn.example.com/b.jpg',
    ],
    [
      { contentUrl: 'https://cdn.example.com/c.jpg' },
      'https://cdn.example.com/c.jpg',
    ],
    [
      ['', 'javascript:alert(1)', 'https://cdn.example.com/d.jpg'],
      'https://cdn.example.com/d.jpg',
    ],
    // An unusable `url` does not hide a good `contentUrl`.
    [{ url: '', contentUrl: '/soup.jpg' }, 'https://example.com/soup.jpg'],
    [{ url: '   ', contentUrl: '/soup.jpg' }, 'https://example.com/soup.jpg'],
    [
      {
        url: 'javascript:alert(1)',
        contentUrl: 'https://cdn.example.com/e.jpg',
      },
      'https://cdn.example.com/e.jpg',
    ],
    [
      { url: 5, contentUrl: 'https://cdn.example.com/f.jpg' },
      'https://cdn.example.com/f.jpg',
    ],
    [
      { url: null, contentUrl: 'https://cdn.example.com/g.jpg' },
      'https://cdn.example.com/g.jpg',
    ],
    // A good `url` stays the first choice.
    [
      { url: '/first.jpg', contentUrl: '/second.jpg' },
      'https://example.com/first.jpg',
    ],
    // Both unusable: the next picture is tried.
    [
      [{ url: '', contentUrl: 'ftp://x/a.jpg' }, '/next.jpg'],
      'https://example.com/next.jpg',
    ],
  ])('reads %j', (value, expected) => {
    expect(image(value)).toBe(expected);
  });

  it.each([
    [undefined],
    [''],
    [5],
    [{}],
    ['javascript:alert(1)'],
    ['data:image/png;base64,AAAA'],
    ['ftp://example.com/a.jpg'],
  ])('gives null for %j', value => {
    expect(image(value)).toBeNull();
  });

  it('cannot resolve a relative address without a page address', () => {
    expect(image('/a.jpg', { pageUrl: null })).toBeNull();
    expect(image('https://cdn.example.com/a.jpg', { pageUrl: null })).toBe(
      'https://cdn.example.com/a.jpg'
    );
  });
});

describe('equipment of an imported recipe', () => {
  it('comes from the tool field and from the steps', async () => {
    const { mapRecipe } = await import('./map-recipe');

    const result = mapRecipe(
      {
        name: 'Cake',
        recipeIngredient: ['flour'],
        recipeInstructions: ['Bake for 30 minutes.'],
        tool: [
          { '@type': 'HowToTool', name: 'Stand mixer' },
          { '@type': 'HowToTool', name: 'food&nbsp;processor' },
          'slow&#32;cooker',
          'blender',
          // Pages also carry empty entries and tools with no name.
          null,
          { '@type': 'HowToTool' },
        ],
      },
      {
        pageUrl: null,
        pageLanguage: 'en',
        uiLocale: 'en',
        sourceUrl: '',
      }
    );

    expect(result).toMatchObject({
      ok: true,
      input: {
        equipment: [
          'oven',
          'mixer',
          'food-processor',
          'blender',
          'slow-cooker',
        ],
      },
    });
  });
});
