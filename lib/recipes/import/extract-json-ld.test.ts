import { describe, expect, it } from 'vitest';
import { extractJsonLdBlocks, findRecipeNode } from './extract-json-ld';

const script = (json: string, attrs = 'type="application/ld+json"') =>
  `<script ${attrs}>${json}</script>`;

describe('extractJsonLdBlocks', () => {
  it('reads every ld+json script and nothing else', () => {
    const html = `<html><head>
      ${script('{"a":1}')}
      <script>var x = {"b":2};</script>
      <script type="text/javascript">{"c":3}</script>
      ${script('[{"d":4}]')}
    </head></html>`;

    expect(extractJsonLdBlocks(html)).toEqual([{ a: 1 }, [{ d: 4 }]]);
  });

  it('accepts other quoting, case and attributes', () => {
    const html = [
      `<SCRIPT TYPE='application/ld+json'>{"a":1}</SCRIPT>`,
      `<script id="x" type=application/ld+json data-n="1">{"b":2}</script >`,
    ].join('');

    expect(extractJsonLdBlocks(html)).toEqual([{ a: 1 }, { b: 2 }]);
  });

  it('finds the end of the opening tag outside quoted attributes', () => {
    const html = [
      `<script data-note=">" type="application/ld+json">{"a":1}</script>`,
      `<script data-note='a > b' type='application/ld+json'>{"b":2}</script>`,
      `<script data-note="<script>" type=application/ld+json>{"c":3}</script>`,
    ].join('');

    expect(extractJsonLdBlocks(html)).toEqual([{ a: 1 }, { b: 2 }, { c: 3 }]);
  });

  it('does not take text inside another attribute for the type', () => {
    const html = [
      `<script data-note='type="application/ld+json"'>{"a":1}</script>`,
      `<script data-note="x" type="text/plain">{"b":2}</script>`,
      script('{"real":true}'),
    ].join('');

    expect(extractJsonLdBlocks(html)).toEqual([{ real: true }]);
  });

  it.each([
    ['data-type', `data-type="application/ld+json"`],
    ['x-type', `x-type=application/ld+json`],
    ['mytype', `mytype='application/ld+json'`],
    ['a type that only starts alike', `type="application/ld+jsonx"`],
    ['an empty type', `type=""`],
    ['no value', `type`],
  ])('does not treat %s as the script type', (_name, attrs) => {
    expect(extractJsonLdBlocks(script('{"a":1}', attrs))).toEqual([]);
  });

  it('uses the first of two type attributes, as a browser does', () => {
    expect(
      extractJsonLdBlocks(
        script('{"a":1}', 'type="text/plain" type="application/ld+json"')
      )
    ).toEqual([]);
    expect(
      extractJsonLdBlocks(
        script('{"a":1}', 'type="application/ld+json" type="text/plain"')
      )
    ).toEqual([{ a: 1 }]);
  });

  it('accepts a type with parameters and spaces', () => {
    expect(
      extractJsonLdBlocks(
        script('{"a":1}', 'type = " Application/LD+JSON ; charset=utf-8 "')
      )
    ).toEqual([{ a: 1 }]);
  });

  it('stops at a quote that never closes', () => {
    expect(
      extractJsonLdBlocks('<script data-x="oops type="application/ld+json">{}')
    ).toEqual([]);
  });

  it('is fast on a page of many unfinished attributes', () => {
    const started = Date.now();
    extractJsonLdBlocks('<script a="'.repeat(100_000));
    extractJsonLdBlocks('<script a=b '.repeat(100_000));
    extractJsonLdBlocks('<script a = '.repeat(100_000));
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it('skips scripts inside an HTML comment', () => {
    const html =
      `<!-- ${script('{"old":true}')} -->` +
      script('{"current":true}') +
      `<!--${script('{"gone":true}')}-->`;

    expect(extractJsonLdBlocks(html)).toEqual([{ current: true }]);
  });

  it('keeps comment wrappers inside a script, and reads on after a comment', () => {
    const html = `<!-- note -->${script('<!-- {"a":1} -->')}<!-- x -->${script('{"b":2}')}`;
    expect(extractJsonLdBlocks(html)).toEqual([{ a: 1 }, { b: 2 }]);
  });

  it('treats `<!-->` and `<!--->` as empty comments', () => {
    const html = `<!-->${script('{"a":1}')}<!--->${script('{"b":2}')}`;
    expect(extractJsonLdBlocks(html)).toEqual([{ a: 1 }, { b: 2 }]);
  });

  it('reads nothing after a comment that never ends', () => {
    expect(
      extractJsonLdBlocks(`${script('{"a":1}')}<!-- ${script('{"b":2}')}`)
    ).toEqual([{ a: 1 }]);
  });

  it('is fast with many comments and many scripts', () => {
    const started = Date.now();
    extractJsonLdBlocks('<!-- a -->'.repeat(200_000) + script('{"a":1}'));
    extractJsonLdBlocks('<script>x</script>'.repeat(100_000));
    extractJsonLdBlocks('<!-- '.repeat(200_000));
    expect(Date.now() - started).toBeLessThan(1500);
  });

  it('is not hidden by a comment marker inside a quoted attribute', () => {
    const html =
      `<div title="<!--"></div>${script('{"a":1}')}<!-- end -->` +
      `<p data-note='<!--'>x</p>${script('{"b":2}')}`;

    expect(extractJsonLdBlocks(html)).toEqual([{ a: 1 }, { b: 2 }]);
  });

  it('ignores scripts inside a style, textarea or title', () => {
    const html =
      `<style>/* ${script('{"old":1}')} */</style>` +
      `<textarea>${script('{"old":2}')}</textarea>` +
      `<title>${script('{"old":3}')}</title>` +
      script('{"real":true}');

    expect(extractJsonLdBlocks(html)).toEqual([{ real: true }]);
  });

  it('skips a block that is not JSON and keeps the others', () => {
    const html = script('{oops') + script('{"ok":true}');
    expect(extractJsonLdBlocks(html)).toEqual([{ ok: true }]);
  });

  it('repairs raw line breaks inside strings', () => {
    const html = script('{"name":"Two\nlines"}');
    expect(extractJsonLdBlocks(html)).toEqual([{ name: 'Two lines' }]);
  });

  it('takes off comment and CDATA wrappers', () => {
    expect(extractJsonLdBlocks(script('<!-- {"a":1} -->'))).toEqual([{ a: 1 }]);
    expect(extractJsonLdBlocks(script('//<![CDATA[\n{"a":1}\n//]]>'))).toEqual([
      { a: 1 },
    ]);
  });

  it('stops at a script that never ends', () => {
    expect(
      extractJsonLdBlocks(
        `${script('{"a":1}')}<script type="application/ld+json">{"b":`
      )
    ).toEqual([{ a: 1 }]);
  });

  it('stops at a tag that never closes', () => {
    expect(extractJsonLdBlocks('<script type="application/ld+json"')).toEqual(
      []
    );
  });

  it('gives nothing for a page without scripts', () => {
    expect(extractJsonLdBlocks('<p>Hello</p>')).toEqual([]);
    expect(extractJsonLdBlocks('')).toEqual([]);
  });

  it('reads at most 50 blocks', () => {
    const html = Array.from({ length: 80 }, () => script('{"a":1}')).join('');
    expect(extractJsonLdBlocks(html)).toHaveLength(50);
  });

  it('is fast on a page of many unfinished script tags', () => {
    const started = Date.now();
    extractJsonLdBlocks('<script '.repeat(250_000));
    expect(Date.now() - started).toBeLessThan(1000);
  });
});

describe('findRecipeNode', () => {
  const recipe = { '@type': 'Recipe', name: 'Soup' };

  it.each([
    ['a plain block', [recipe]],
    ['a list', [[{ '@type': 'Article' }, recipe]]],
    [
      '@graph',
      [
        {
          '@context': 'https://schema.org',
          '@graph': [{ '@type': 'WebSite' }, recipe],
        },
      ],
    ],
    ['a list of types', [{ '@type': ['Thing', 'Recipe'], name: 'Soup' }]],
    [
      'a schema.org address as type',
      [{ '@type': 'https://schema.org/Recipe', name: 'Soup' }],
    ],
    ['a lower case type', [{ '@type': 'recipe', name: 'Soup' }]],
    ['a main entity', [{ '@type': 'WebPage', mainEntity: recipe }]],
  ])('finds it in %s', (_label, blocks) => {
    expect(findRecipeNode(blocks)).toMatchObject({ name: 'Soup' });
  });

  it('returns the first recipe', () => {
    const second = { '@type': 'Recipe', name: 'Stew' };
    expect(findRecipeNode([recipe, second])).toBe(recipe);
  });

  it.each([
    [[]],
    [[{ '@type': 'Article' }]],
    [[null, 5, 'text']],
    [[{ '@type': 5 }]],
    [[{ '@type': 'RecipeBook' }]],
  ])('returns null for %j', blocks => {
    expect(findRecipeNode(blocks)).toBeNull();
  });

  it('gives up on very deep nesting', () => {
    let deep: unknown = recipe;
    for (let level = 0; level < 20; level++) deep = { child: deep };
    expect(findRecipeNode([deep])).toBeNull();
  });

  it('gives up on huge pages of nodes', () => {
    const many = Array.from({ length: 9000 }, () => ({ '@type': 'Thing' }));
    expect(findRecipeNode([[...many, recipe]])).toBeNull();
  });
});
