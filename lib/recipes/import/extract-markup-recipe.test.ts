// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findMarkupRecipeNode } from './extract-markup-recipe';

const SUPICHKA = new URL('./fixtures/supichka-rdfa.html', import.meta.url);

const page = (body: string) => `<html lang="en"><body>${body}</body></html>`;

/**
 * The node without its `@type` keys, at every level. The shape tests compare
 * the properties; the type tests below check `@type` on their own.
 */
const untyped = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(untyped);
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => key !== '@type')
      .map(([key, inner]) => [key, untyped(inner)])
  );
};

describe('findMarkupRecipeNode', () => {
  it('returns null when the page marks up no recipe', () => {
    expect(
      findMarkupRecipeNode(page('<div itemscope><p>Hi</p></div>'))
    ).toBeNull();
  });

  it('reads microdata: itemprop values, with a content attribute first', () => {
    const node = findMarkupRecipeNode(
      page(`<div itemscope itemtype="https://schema.org/Recipe">
        <h1 itemprop="name">Tomato soup</h1>
        <meta itemprop="totalTime" content="PT45M">
        <img itemprop="image" src="/soup.jpg" alt="">
        <span itemprop="recipeIngredient">4 tomatoes</span>
        <span itemprop="recipeIngredient">1 onion</span>
      </div>`)
    );

    expect(untyped(node)).toEqual({
      name: 'Tomato soup',
      totalTime: 'PT45M',
      image: '/soup.jpg',
      recipeIngredient: ['4 tomatoes', '1 onion'],
    });
  });

  it('reads RDFa: typeof and property, with the schema.org prefix removed', () => {
    const node = findMarkupRecipeNode(
      page(`<div vocab="https://schema.org/" typeof="Recipe">
        <span property="name">Soup</span>
        <span property="schema:recipeYield">4 servings</span>
      </div>`)
    );

    expect(untyped(node)).toEqual({ name: 'Soup', recipeYield: '4 servings' });
  });

  it('accepts the Recipe type written with the full schema.org address', () => {
    const node = findMarkupRecipeNode(
      page(
        '<div typeof="https://schema.org/Recipe"><span property="name">A</span></div>'
      )
    );

    expect(untyped(node)).toEqual({ name: 'A' });
  });

  it('ignores items of other types', () => {
    const node = findMarkupRecipeNode(
      page(`<div itemscope itemtype="https://schema.org/Person">
        <span itemprop="name">Ann</span></div>
        <div itemscope itemtype="https://schema.org/Recipe">
        <span itemprop="name">Soup</span></div>`)
    );

    expect(untyped(node)).toEqual({ name: 'Soup' });
  });

  it('keeps a nested item as an object and does not mix its properties in', () => {
    const node = findMarkupRecipeNode(
      page(`<div itemscope itemtype="https://schema.org/Recipe">
        <span itemprop="name">Soup</span>
        <div itemprop="nutrition" itemscope itemtype="https://schema.org/NutritionInformation">
          <span itemprop="calories">120 kcal</span>
        </div>
        <div itemscope itemprop="image" itemtype="https://schema.org/ImageObject">
          <span itemprop="url">/photo.jpg</span>
        </div>
      </div>`)
    );

    expect(untyped(node)).toEqual({
      name: 'Soup',
      nutrition: { calories: '120 kcal' },
      image: { url: '/photo.jpg' },
    });
  });

  it('does not read properties of a nested item that has no name', () => {
    const node = findMarkupRecipeNode(
      page(`<div itemscope itemtype="https://schema.org/Recipe">
        <span itemprop="name">Soup</span>
        <div itemscope itemtype="https://schema.org/Thing">
          <span itemprop="description">Inner</span>
        </div>
      </div>`)
    );

    expect(untyped(node)).toEqual({ name: 'Soup' });
  });

  it('gives an ingredient the text of its whole row', () => {
    const node = findMarkupRecipeNode(
      page(`<div itemscope itemtype="https://schema.org/Recipe">
        <ul>
          <li><span itemprop="recipeIngredient">Flour</span>
            <span class="qty">2 cups</span></li>
          <li><span itemprop="recipeIngredient">Salt</span></li>
        </ul>
        <table><tr><td><span itemprop="recipeIngredient">Oil</span></td>
          <td>1 tbsp</td></tr></table>
      </div>`)
    );

    expect(untyped(node)).toEqual({
      recipeIngredient: ['Flour 2 cups', 'Salt', 'Oil 1 tbsp'],
    });
  });

  it('reads each ingredient of a list whose items are not closed', () => {
    const node = findMarkupRecipeNode(
      page(`<div itemscope itemtype="https://schema.org/Recipe">
        <ul><li><p itemprop="recipeIngredient">Salt<li><p itemprop="recipeIngredient">Oil</ul>
      </div>`)
    );

    expect(untyped(node)).toEqual({ recipeIngredient: ['Salt', 'Oil'] });
  });

  it('uses the first ordered list as steps when the page marks no steps', () => {
    const node = findMarkupRecipeNode(
      page(`<div itemscope itemtype="https://schema.org/Recipe">
        <span itemprop="name">Soup</span>
        <ol><li>Chop.</li><li>Boil.</li></ol>
        <ol><li>Not this one.</li></ol>
      </div>`)
    );

    expect(untyped(node)).toEqual({
      name: 'Soup',
      recipeInstructions: ['Chop.', 'Boil.'],
    });
  });

  it('keeps marked-up steps over an ordered list', () => {
    const node = findMarkupRecipeNode(
      page(`<div itemscope itemtype="https://schema.org/Recipe">
        <div itemprop="recipeInstructions">Marked step.</div>
        <ol><li>List step.</li></ol>
      </div>`)
    );

    expect(untyped(node)).toEqual({ recipeInstructions: 'Marked step.' });
  });

  it('does not take steps from a list inside a nested item', () => {
    const node = findMarkupRecipeNode(
      page(`<div itemscope itemtype="https://schema.org/Recipe">
        <div itemscope itemtype="https://schema.org/Thing">
          <ol><li>Not a step.</li></ol>
        </div>
      </div>`)
    );

    expect(untyped(node)).toEqual({});
  });

  it('gives one value per item of a named list', () => {
    const node = findMarkupRecipeNode(
      page(`<div itemscope itemtype="https://schema.org/Recipe">
        <ol itemprop="recipeInstructions">
          <li>Chop the onion.</li>
          <li>Simmer for 10 minutes.</li>
        </ol>
      </div>`)
    );

    expect(untyped(node)).toEqual({
      recipeInstructions: ['Chop the onion.', 'Simmer for 10 minutes.'],
    });
  });

  it('reads a link by its address, and by its text when it has no address', () => {
    const node = findMarkupRecipeNode(
      page(`<div itemscope itemtype="https://schema.org/Recipe">
        <a itemprop="url" href="/soup">Read more</a>
        <a itemprop="author">Ann</a>
        <span itemprop="keywords">soup</span>
        <a itemprop="keywords">cheap</a>
      </div>`)
    );

    expect(untyped(node)).toEqual({
      url: '/soup',
      author: 'Ann',
      keywords: ['soup', 'cheap'],
    });
  });

  it('reads a time by its datetime and a media source by its src', () => {
    const node = findMarkupRecipeNode(
      page(`<div itemscope itemtype="https://schema.org/Recipe">
        <time itemprop="datePublished" datetime="2026-12-01">Dec 1</time>
        <video itemprop="video" src="/clip.mp4"></video>
      </div>`)
    );

    expect(untyped(node)).toEqual({
      datePublished: '2026-12-01',
      video: '/clip.mp4',
    });
  });

  it('decodes entities in values and text, and keeps Cyrillic text', () => {
    const node = findMarkupRecipeNode(
      page(`<div itemscope itemtype="https://schema.org/Recipe">
        <span itemprop="name">Хумус &amp; &frac12; боб</span>
        <meta itemprop="description" content="Tom &amp; Jerry">
      </div>`)
    );

    expect(untyped(node)).toEqual({
      name: 'Хумус & ½ боб',
      description: 'Tom & Jerry',
    });
  });

  it('collapses white space and separates block text', () => {
    const node = findMarkupRecipeNode(
      page(`<div itemscope itemtype="https://schema.org/Recipe">
        <div itemprop="name">  Tomato
           soup  </div>
        <span itemprop="text">Mix<br>well</span>
      </div>`)
    );

    expect(untyped(node)).toEqual({ name: 'Tomato soup', text: 'Mix well' });
  });

  it('reads the first recipe when there are several', () => {
    const node = findMarkupRecipeNode(
      page(`<div itemscope itemtype="https://schema.org/Recipe">
        <span itemprop="name">First</span></div>
        <div itemscope itemtype="https://schema.org/Recipe">
        <span itemprop="name">Second</span></div>`)
    );

    expect(untyped(node)).toEqual({ name: 'First' });
  });

  it('skips script text inside the recipe', () => {
    const node = findMarkupRecipeNode(
      page(`<div itemscope itemtype="https://schema.org/Recipe">
        <div itemprop="name">Soup<script>var x = 1;</script></div>
      </div>`)
    );

    expect(untyped(node)).toEqual({ name: 'Soup' });
  });

  it('reads the real RDFa recipe page: name, ingredients, times and image', () => {
    const html = readFileSync(SUPICHKA, 'utf8');

    const node = findMarkupRecipeNode(html);

    expect(node?.name).toBe('Хумус от бял боб със сушени домати');
    expect(node?.recipeCategory).toBe('салати');
    expect(node?.totalTime).toBe('PT5M');
    expect(node?.image).toBe('/files/images/3802/fit_1400_933.jpg');
    expect(node?.recipeIngredient).toHaveLength(7);
    expect(node?.recipeIngredient).toContain('боб 1 чаена чаша (сварен)');
    expect(node?.recipeInstructions).toHaveLength(2);
    expect(String(node?.description)).toContain('Хумусът зае своето място');
  });

  it('keeps an explicit ingredient content instead of the row text', () => {
    const node = findMarkupRecipeNode(
      page(`<div itemscope itemtype="https://schema.org/Recipe"><ul>
        <li><meta itemprop="recipeIngredient" content="2 cups flour"><span>Flour</span></li>
      </ul></div>`)
    );

    expect(node).toMatchObject({ recipeIngredient: '2 cups flour' });
  });

  it('skips a type of another vocabulary that only ends in Recipe', () => {
    const node = findMarkupRecipeNode(
      page(`<div itemscope itemtype="https://example.org/Recipe">
        <span itemprop="name">Wrong</span></div>
        <div itemscope itemtype="https://schema.org/Recipe">
        <span itemprop="name">Right</span></div>`)
    );

    expect(node).toMatchObject({ name: 'Right' });
  });

  it('refuses a bare RDFa term under another vocabulary', () => {
    const node = findMarkupRecipeNode(
      page(`<div vocab="https://example.org/" typeof="Recipe">
        <span property="name">Wrong</span></div>`)
    );

    expect(node).toBeNull();
  });

  it('reads properties and a list nested inside a named element', () => {
    const node = findMarkupRecipeNode(
      page(`<div itemscope itemtype="https://schema.org/Recipe">
        <div itemprop="description">Intro <span itemprop="name">Soup</span>
          <ol><li>Mix.</li></ol></div>
      </div>`)
    );

    expect(node).toMatchObject({ name: 'Soup', recipeInstructions: ['Mix.'] });
  });

  it('keeps the schema.org type of the recipe and of a nested item', () => {
    const node = findMarkupRecipeNode(
      page(`<div itemscope itemtype="https://schema.org/Recipe">
        <div itemprop="recipeInstructions" itemscope itemtype="https://schema.org/HowToSection">
          <span itemprop="name">Sauce</span>
          <span itemprop="itemListElement" itemscope itemtype="https://schema.org/HowToStep">
            <span itemprop="text">Mix.</span></span>
        </div>
      </div>`)
    );

    expect(node).toMatchObject({
      '@type': 'Recipe',
      recipeInstructions: {
        '@type': 'HowToSection',
        name: 'Sauce',
        itemListElement: { text: 'Mix.' },
      },
    });
  });
});
