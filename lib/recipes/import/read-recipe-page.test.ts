// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ safeFetch: vi.fn() }));
vi.mock('@/lib/net/safe-fetch', () => ({ safeFetch: mocks.safeFetch }));

import { readFileSync } from 'node:fs';

const { MAX_PAGE_BYTES, fetchRecipePage, readRecipeFromHtml } =
  await import('./read-recipe-page');

const RECIPE = {
  '@context': 'https://schema.org',
  '@type': 'Recipe',
  name: 'Tomato soup',
  recipeIngredient: ['4 tomatoes'],
  recipeInstructions: ['Simmer.'],
  image: '/soup.jpg',
};

const page = (json: unknown, htmlTag = '<html>') =>
  `${htmlTag}<head><script type="application/ld+json">${JSON.stringify(json)}</script></head></html>`;

const context = {
  pageUrl: 'https://example.com/soup',
  sourceUrl: 'https://example.com/soup',
  uiLocale: 'en' as const,
};

describe('fetchRecipePage', () => {
  beforeEach(() => mocks.safeFetch.mockReset());

  it('asks the safe fetcher for a page of limited size', async () => {
    mocks.safeFetch.mockResolvedValue({
      ok: true,
      url: 'https://example.com/final',
      contentType: 'text/html',
      contentTypeHeader: 'text/html; charset=utf-8',
      body: new TextEncoder().encode('<p>Супа</p>'),
    });

    const result = await fetchRecipePage('https://example.com/soup');

    expect(result).toEqual({
      ok: true,
      html: '<p>Супа</p>',
      url: 'https://example.com/final',
    });
    expect(mocks.safeFetch).toHaveBeenCalledWith(
      'https://example.com/soup',
      expect.objectContaining({
        maxBytes: MAX_PAGE_BYTES,
        contentTypes: ['text/html', 'application/xhtml+xml'],
      })
    );
  });

  it('decodes the page in the charset it declares', async () => {
    mocks.safeFetch.mockResolvedValue({
      ok: true,
      url: 'https://example.com/',
      contentType: 'text/html',
      contentTypeHeader: 'text/html; charset=windows-1251',
      body: new Uint8Array([0xd1, 0xf3, 0xef, 0xe0]),
    });

    const result = await fetchRecipePage('https://example.com/');

    expect(result).toMatchObject({ html: 'Супа' });
  });

  it.each([
    ['invalidUrl', 'invalidUrl'],
    ['blockedAddress', 'unreachable'],
    ['dnsFailed', 'unreachable'],
    ['networkError', 'unreachable'],
    ['tooManyRedirects', 'unreachable'],
    ['timeout', 'timeout'],
    ['badStatus', 'refused'],
    ['badContentType', 'notHtml'],
    ['tooLarge', 'tooLarge'],
  ])('turns the fetch error %s into %s', async (code, expected) => {
    mocks.safeFetch.mockResolvedValue({ ok: false, error: code });

    expect(await fetchRecipePage('https://example.com/')).toEqual({
      ok: false,
      error: expected,
    });
  });

  it('does not tell a blocked address from one that does not exist', async () => {
    mocks.safeFetch.mockResolvedValueOnce({
      ok: false,
      error: 'blockedAddress',
    });
    mocks.safeFetch.mockResolvedValueOnce({ ok: false, error: 'dnsFailed' });

    const blocked = await fetchRecipePage('http://10.0.0.1/');
    const missing = await fetchRecipePage('http://nope.example/');

    expect(blocked).toEqual(missing);
  });
});

describe('readRecipeFromHtml', () => {
  const RDFA_PAGE = `<html lang="en"><body>
    <div vocab="https://schema.org/" typeof="Recipe">
      <span property="name">Tomato soup</span>
      <div property="recipeIngredient">4 tomatoes</div>
      <div property="recipeInstructions">Simmer.</div>
      <img property="image" src="/soup.jpg">
    </div></body></html>`;

  it('reads RDFa when the page has no JSON-LD', () => {
    const result = readRecipeFromHtml(RDFA_PAGE, context);

    expect(result).toMatchObject({
      ok: true,
      input: {
        name: 'Tomato soup',
        ingredients: ['4 tomatoes'],
        steps: ['Simmer.'],
        language: 'en',
      },
      imageUrl: 'https://example.com/soup.jpg',
    });
  });

  it('reads microdata when the page has no JSON-LD', () => {
    const result = readRecipeFromHtml(
      `<div itemscope itemtype="https://schema.org/Recipe">
        <span itemprop="name">Tomato soup</span>
        <span itemprop="recipeIngredient">4 tomatoes</span>
        <span itemprop="recipeInstructions">Simmer.</span>
      </div>`,
      context
    );

    expect(result).toMatchObject({
      ok: true,
      input: { name: 'Tomato soup', ingredients: ['4 tomatoes'] },
    });
  });

  it('gives the same steps for a section in microdata as in JSON-LD', () => {
    const microdata = `<div itemscope itemtype="https://schema.org/Recipe">
        <span itemprop="name">Soup</span>
        <span itemprop="recipeIngredient">1 onion</span>
        <div itemprop="recipeInstructions" itemscope itemtype="https://schema.org/HowToSection">
          <span itemprop="name">Sauce</span>
          <span itemprop="itemListElement" itemscope itemtype="https://schema.org/HowToStep"><span itemprop="text">Mix.</span></span>
          <span itemprop="itemListElement" itemscope itemtype="https://schema.org/HowToStep"><span itemprop="text">Heat.</span></span>
        </div></div>`;
    const jsonLd = {
      '@type': 'Recipe',
      name: 'Soup',
      recipeIngredient: ['1 onion'],
      recipeInstructions: [
        {
          '@type': 'HowToSection',
          name: 'Sauce',
          itemListElement: [
            { '@type': 'HowToStep', text: 'Mix.' },
            { '@type': 'HowToStep', text: 'Heat.' },
          ],
        },
      ],
    };

    const fromMicrodata = readRecipeFromHtml(microdata, context);
    const fromJsonLd = readRecipeFromHtml(page(jsonLd), context);

    expect(fromMicrodata).toMatchObject({
      ok: true,
      input: { steps: ['Sauce: Mix.', 'Heat.'] },
    });
    expect(fromMicrodata).toEqual(fromJsonLd);
  });

  it('prefers JSON-LD when the page has both', () => {
    const markup = `<div itemscope itemtype="https://schema.org/Recipe">
        <span itemprop="name">Markup name</span></div>`;

    const result = readRecipeFromHtml(
      page(RECIPE).replace('<head>', `<head>${markup}`),
      context
    );

    expect(result).toMatchObject({ ok: true, input: { name: 'Tomato soup' } });
  });

  it('imports the example page: ingredient rows and the steps list', () => {
    const html = readFileSync(
      new URL('./fixtures/supichka-rdfa.html', import.meta.url),
      'utf8'
    );

    const result = readRecipeFromHtml(html, context);

    expect(result).toMatchObject({
      ok: true,
      input: {
        name: 'Хумус от бял боб със сушени домати',
        language: 'bg',
        category: 'салати',
        servings: 6,
        prepMinutes: null,
        cookMinutes: 5,
      },
    });
    if (!result.ok) return;
    expect(result.input.ingredients).toHaveLength(7);
    expect(result.input.ingredients[0]).toBe('боб 1 чаена чаша (сварен)');
    expect(result.input.steps).toHaveLength(2);
  });

  it('reports no recipe when neither source has one', () => {
    expect(
      readRecipeFromHtml('<html><body><p>Nothing</p></body></html>', context)
    ).toEqual({ ok: false, error: 'noRecipe' });
  });

  it('reads the recipe of a page', () => {
    const result = readRecipeFromHtml(page(RECIPE), context);

    expect(result).toMatchObject({
      ok: true,
      input: {
        name: 'Tomato soup',
        language: 'en',
        sourceUrl: 'https://example.com/soup',
      },
      imageUrl: 'https://example.com/soup.jpg',
    });
  });

  it('finds the recipe inside @graph', () => {
    const result = readRecipeFromHtml(
      page({ '@graph': [{ '@type': 'WebSite' }, RECIPE] }),
      context
    );

    expect(result).toMatchObject({ ok: true });
  });

  it('uses the language of the page when the recipe has none', () => {
    const result = readRecipeFromHtml(
      page(RECIPE, '<html lang="bg-BG">'),
      context
    );

    expect(result).toMatchObject({ ok: true, input: { language: 'bg' } });
  });

  it('reads the real lang attribute, not data-lang', () => {
    const result = readRecipeFromHtml(
      page(RECIPE, '<html data-lang="bg" lang="en">'),
      { ...context, uiLocale: 'bg' }
    );

    expect(result).toMatchObject({ ok: true, input: { language: 'en' } });
  });

  it('falls back to the screen language', () => {
    const result = readRecipeFromHtml(page(RECIPE, '<html lang="de">'), {
      ...context,
      uiLocale: 'bg',
    });

    expect(result).toMatchObject({ ok: true, input: { language: 'bg' } });
  });

  it('works without a page address (pasted HTML)', () => {
    const result = readRecipeFromHtml(page(RECIPE), {
      ...context,
      pageUrl: null,
      sourceUrl: '',
    });

    expect(result).toMatchObject({
      ok: true,
      input: { sourceUrl: '' },
      imageUrl: null,
    });
  });

  it('says noRecipe for a page without a recipe', () => {
    expect(readRecipeFromHtml(page({ '@type': 'Article' }), context)).toEqual({
      ok: false,
      error: 'noRecipe',
    });
    expect(readRecipeFromHtml('<p>Hello</p>', context)).toEqual({
      ok: false,
      error: 'noRecipe',
    });
  });

  it('says invalidRecipe for a recipe that cannot be stored', () => {
    expect(
      readRecipeFromHtml(page({ ...RECIPE, recipeIngredient: [] }), context)
    ).toEqual({ ok: false, error: 'invalidRecipe' });
  });
});
