/**
 * Finds the schema.org `Recipe` in a web page. Most recipe sites describe
 * their recipe in a `<script type="application/ld+json">` block, for search
 * engines; that is what the importer reads. No HTML parser is needed: the
 * scripts are cut out of the text, and the JSON inside is parsed (and later
 * validated) like any other outside data.
 */

import { createTagFinder, readOpeningTag } from './html-tag';

/** Limits so a hostile page cannot make the search expensive. */
const MAX_BLOCKS = 50;
const MAX_NODES = 5000;
const MAX_DEPTH = 8;

const SCRIPT_START = /<script\b/gi;
const SCRIPT_END = /<\/script\s*>/gi;
/** Whether the attributes say the script holds JSON-LD. */
const isJsonLd = (attributes: Map<string, string>): boolean =>
  (attributes.get('type') ?? '').split(';')[0].trim().toLowerCase() ===
  'application/ld+json';

/** Takes off the wrappers some sites put around the JSON. */
const unwrap = (source: string): string =>
  source
    .trim()
    .replace(/^<!--/, '')
    .replace(/-->$/, '')
    .replace(/^\s*\/\/\s*<!\[CDATA\[/, '')
    .replace(/\/\/\s*\]\]>\s*$/, '')
    .replace(/^\s*<!\[CDATA\[/, '')
    .replace(/\]\]>\s*$/, '')
    .trim();

const parseJson = (source: string): unknown => {
  const text = unwrap(source);
  try {
    return JSON.parse(text);
  } catch {
    // Raw line breaks inside strings are a common mistake; as white space
    // they are harmless.
    try {
      return JSON.parse(text.replace(/[\u0000-\u001f]+/g, ' '));
    } catch {
      return undefined;
    }
  }
};

/**
 * The parsed contents of every `application/ld+json` script of the page. Each
 * search moves forward only, so the work is linear in the size of the page.
 */
export const extractJsonLdBlocks = (html: string): unknown[] => {
  const blocks: unknown[] = [];
  let position = 0;

  // Scripts inside an HTML comment are not part of the page.
  const nextScript = createTagFinder(html, SCRIPT_START);

  while (blocks.length < MAX_BLOCKS) {
    const start = nextScript(position);
    if (!start) break;

    const tag = readOpeningTag(html, start.index + start[0].length);
    if (!tag) break;
    const tagEnd = tag.end;
    SCRIPT_END.lastIndex = tagEnd + 1;
    const end = SCRIPT_END.exec(html);
    if (!end) break;
    position = end.index + end[0].length;

    if (isJsonLd(tag.attributes)) {
      const parsed = parseJson(html.slice(tagEnd + 1, end.index));
      if (parsed !== undefined) blocks.push(parsed);
    }
  }
  return blocks;
};

const isRecipeType = (type: unknown): boolean => {
  const types = Array.isArray(type) ? type : [type];
  return types.some(
    item =>
      typeof item === 'string' &&
      /^(?:https?:\/\/schema\.org\/)?Recipe$/i.test(item.trim())
  );
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * The first `Recipe` among the blocks. It may be the block itself, an item of
 * a list, inside `@graph`, or nested in another object (a web page that has a
 * recipe as its main entity).
 */
export const findRecipeNode = (
  blocks: unknown[]
): Record<string, unknown> | null => {
  let visited = 0;

  const search = (
    value: unknown,
    depth: number
  ): Record<string, unknown> | null => {
    if (depth > MAX_DEPTH || visited >= MAX_NODES) return null;
    visited++;

    if (Array.isArray(value)) {
      for (const item of value) {
        const found = search(item, depth + 1);
        if (found) return found;
      }
      return null;
    }
    if (!isObject(value)) return null;
    if (isRecipeType(value['@type'])) return value;

    for (const [key, child] of Object.entries(value)) {
      if (key.startsWith('@') && key !== '@graph') continue;
      const found = search(child, depth + 1);
      if (found) return found;
    }
    return null;
  };

  return search(blocks, 0);
};
