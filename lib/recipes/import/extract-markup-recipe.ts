/**
 * Finds the schema.org `Recipe` that a page marks up inline: RDFa
 * (`typeof="Recipe"` with `property="..."`) or microdata (`itemscope` with
 * `itemtype=".../Recipe"` and `itemprop="..."`). The result has the same shape
 * as a JSON-LD recipe (property name to value), so the same mapper and Zod
 * checks read it. Pages are untrusted: nothing here is trusted or rendered.
 */

import { decodeEntities } from './html-text';
import { parseHtmlTree, type HtmlElement, type HtmlNode } from './html-tree';

type Json = Record<string, unknown>;

/** Elements that display a picture or media: their address is in `src`. */
const SOURCE_ATTRIBUTE: Record<string, string> = {
  img: 'src',
  source: 'src',
  video: 'src',
  audio: 'src',
  iframe: 'src',
  embed: 'src',
  object: 'data',
  a: 'href',
  area: 'href',
  link: 'href',
};

const LINK_ELEMENTS = new Set(['a', 'area', 'link']);

/** Elements that hold one row of a list or table, such as an ingredient line. */
const ROW_ELEMENTS = new Set(['li', 'tr']);

/** Elements that separate words when their text is joined. */
const BLOCK_ELEMENTS = new Set([
  'br',
  'dd',
  'dt',
  'div',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'li',
  'p',
  'td',
  'th',
  'tr',
]);

/** A schema.org property name without its vocabulary prefix. */
const SCHEMA_PREFIX = /^(?:schema:|https?:\/\/schema\.org\/)/i;
/** A schema.org type written as a full address (microdata `itemtype`, RDFa). */
const SCHEMA_TYPE_URL = /^https?:\/\/schema\.org\/([a-z]+)$/i;
/** A schema.org type written with the conventional `schema:` prefix (RDFa). */
const SCHEMA_TYPE_PREFIX = /^schema:([a-z]+)$/i;

const tokens = (value: string | undefined): string[] =>
  (value ?? '').split(/\s+/).filter(token => token !== '');

/**
 * The names an element gives its value: `itemprop` (microdata) or `property`
 * (RDFa), each without the schema.org prefix. Other vocabularies keep their
 * prefix, so their names never match a recipe field.
 */
const propertyNames = (element: HtmlElement): string[] =>
  [
    ...tokens(element.attributes.get('itemprop')),
    ...tokens(element.attributes.get('property')),
  ].map(name => name.replace(SCHEMA_PREFIX, ''));

/** Whether the element starts an item (microdata `itemscope`, RDFa `typeof`). */
const isItemRoot = (element: HtmlElement): boolean =>
  element.attributes.has('itemscope') || element.attributes.has('typeof');

/**
 * The vocabulary in force at an element: its own RDFa `vocab`, else the one it
 * inherits. An empty `vocab` clears the inherited one, as in RDFa.
 */
const vocabularyOf = (
  element: HtmlElement,
  inherited: string | undefined
): string | undefined => element.attributes.get('vocab')?.trim() ?? inherited;

const isSchemaVocabulary = (vocabulary: string | undefined): boolean =>
  vocabulary !== undefined && /^https?:\/\/schema\.org\/?$/i.test(vocabulary);

/**
 * The schema.org types an item names. Only types of the schema.org vocabulary
 * count: `https://example.org/Recipe` is another type that happens to end in
 * `Recipe`, so it is refused. A bare RDFa term belongs to the vocabulary in
 * force; with none set, it is taken as schema.org.
 */
const schemaTypesOf = (
  element: HtmlElement,
  vocabulary: string | undefined
): string[] => {
  const microdata = tokens(element.attributes.get('itemtype')).map(
    type => SCHEMA_TYPE_URL.exec(type)?.[1]
  );
  const rdfa = tokens(element.attributes.get('typeof')).map(type => {
    const match = SCHEMA_TYPE_PREFIX.exec(type) ?? SCHEMA_TYPE_URL.exec(type);
    if (match) return match[1];
    const bare = /^[a-z]+$/i.test(type);
    return bare && (vocabulary === undefined || isSchemaVocabulary(vocabulary))
      ? type
      : undefined;
  });
  return [...microdata, ...rdfa].filter(
    (type): type is string => type !== undefined
  );
};

/** The text of a node, with spaces between blocks and entities decoded. */
const textOf = (node: HtmlNode): string => {
  if (node.kind === 'text') return decodeEntities(node.value);
  const inner = node.children.map(textOf).join('');
  return BLOCK_ELEMENTS.has(node.name) ? ` ${inner} ` : inner;
};

const cleanText = (value: string): string => value.replace(/\s+/g, ' ').trim();

/** The value of an attribute, decoded and trimmed, or `''` when absent. */
const attributeText = (element: HtmlElement, name: string): string =>
  decodeEntities(element.attributes.get(name) ?? '').trim();

/**
 * The value of a property element as text. A `content` attribute is the value
 * (microdata and RDFa both use it for machine-readable data); a picture or
 * link gives its address; anything else gives its visible text.
 */
const valueOf = (element: HtmlElement): string => {
  const content = element.attributes.get('content');
  if (content !== undefined) return decodeEntities(content).trim();

  if (element.name === 'time' && element.attributes.has('datetime')) {
    return attributeText(element, 'datetime');
  }
  const source = SOURCE_ATTRIBUTE[element.name];
  if (source !== undefined) {
    const address = attributeText(element, source);
    // A link with no address still has its text, which is the value.
    if (address !== '' || !LINK_ELEMENTS.has(element.name)) return address;
  }
  return cleanText(textOf(element));
};

/** Adds a value under a name; a second value makes the name a list. */
const addValue = (node: Json, name: string, value: unknown): void => {
  const existing = node[name];
  if (existing === undefined) node[name] = value;
  else if (Array.isArray(existing)) existing.push(value);
  else node[name] = [existing, value];
};

/**
 * The values of a named element. A list (`ol`, `ul`) gives one value per list
 * item, as a JSON-LD list does; anything else gives one value.
 */
const listItems = (element: HtmlElement): string[] =>
  element.children
    .filter(
      (entry): entry is HtmlElement =>
        entry.kind === 'element' && entry.name === 'li'
    )
    .map(entry => cleanText(textOf(entry)));

const valuesOf = (element: HtmlElement): string[] =>
  element.name === 'ol' || element.name === 'ul'
    ? listItems(element)
    : [valueOf(element)];

/**
 * The properties of one item. A nested item is read as an object of its own
 * and its properties do not leak into this one. Its `@type` is kept (the
 * schema.org types it names), because the mapper reads a `HowToSection`'s name
 * only when its type says so.
 *
 * Two fallbacks for pages that mark up only part of the recipe (0.0.14):
 * an ingredient takes the text of its whole row (`li` or `tr`), because the
 * quantity is often outside the element marked as the ingredient, unless the
 * element gives its own `content`; and when the item has no `recipeInstructions`,
 * the first ordered list in it gives the steps. The list is a guess, so it is
 * used only when the page marks no steps.
 *
 * The walk goes on through a named element's children, so a property nested in
 * another one (or a list inside a description) is still read.
 */
const readItem = (item: HtmlElement, vocabulary: string | undefined): Json => {
  const node: Json = {};
  const types = schemaTypesOf(item, vocabulary);
  if (types.length === 1) node['@type'] = types[0];
  else if (types.length > 1) node['@type'] = types;

  // Held in an object so the walk below can set it (a plain `let` assigned
  // inside a closure is narrowed to `null` by TypeScript).
  const ordered: { steps: string[] | null } = { steps: null };

  const addNamed = (
    element: HtmlElement,
    names: string[],
    row: HtmlElement | null,
    elementVocabulary: string | undefined
  ): void => {
    let values: unknown[];
    if (isItemRoot(element)) {
      values = [readItem(element, elementVocabulary)];
    } else if (
      row &&
      names.includes('recipeIngredient') &&
      element.attributes.get('content') === undefined
    ) {
      values = [cleanText(textOf(row))];
    } else values = valuesOf(element);
    for (const name of names) {
      for (const value of values) addValue(node, name, value);
    }
  };

  const visitChildren = (
    element: HtmlElement,
    row: HtmlElement | null,
    elementVocabulary: string | undefined
  ): void => {
    const inner = ROW_ELEMENTS.has(element.name) ? element : row;
    for (const child of element.children) {
      if (child.kind === 'element') visit(child, inner, elementVocabulary);
    }
  };

  const visit = (
    element: HtmlElement,
    row: HtmlElement | null,
    inherited: string | undefined
  ): void => {
    const elementVocabulary = vocabularyOf(element, inherited);
    const names = propertyNames(element);
    if (names.length > 0) {
      addNamed(element, names, row, elementVocabulary);
      // A nested item is read on its own, so the walk stops at its start.
      if (!isItemRoot(element)) visitChildren(element, row, elementVocabulary);
      return;
    }
    // A nested item without a name is not part of this one.
    if (isItemRoot(element)) return;
    if (element.name === 'ol' && ordered.steps === null) {
      ordered.steps = listItems(element);
    }
    visitChildren(element, row, elementVocabulary);
  };

  for (const child of item.children) {
    if (child.kind === 'element') visit(child, null, vocabulary);
  }
  if (!('recipeInstructions' in node) && ordered.steps?.length) {
    node.recipeInstructions = ordered.steps;
  }
  return node;
};

/**
 * The first recipe item in document order, with the vocabulary in force there,
 * or `null` when there is none.
 */
const findRecipeItem = (
  element: HtmlElement,
  inherited: string | undefined
): { item: HtmlElement; vocabulary: string | undefined } | null => {
  for (const child of element.children) {
    if (child.kind !== 'element') continue;
    const vocabulary = vocabularyOf(child, inherited);
    if (
      isItemRoot(child) &&
      schemaTypesOf(child, vocabulary).includes('Recipe')
    ) {
      return { item: child, vocabulary };
    }
    const found = findRecipeItem(child, vocabulary);
    if (found) return found;
  }
  return null;
};

/**
 * The recipe marked up in the page, as a schema.org-shaped object, or `null`
 * when the page marks up no `Recipe` item. JSON-LD is read before this (see
 * `readRecipeFromHtml`), so this is the second source.
 */
export const findMarkupRecipeNode = (html: string): Json | null => {
  const found = findRecipeItem(parseHtmlTree(html), undefined);
  return found ? readItem(found.item, found.vocabulary) : null;
};
