/**
 * Finds the schema.org `Recipe` in a web page. Most recipe sites describe
 * their recipe in a `<script type="application/ld+json">` block, for search
 * engines; that is what the importer reads. No HTML parser is needed: the
 * scripts are cut out of the text, and the JSON inside is parsed (and later
 * validated) like any other outside data.
 */

/** Limits so a hostile page cannot make the search expensive. */
const MAX_BLOCKS = 50;
const MAX_NODES = 5000;
const MAX_DEPTH = 8;

const SCRIPT_START = /<script\b/gi;
const SCRIPT_END = /<\/script\s*>/gi;
const SPACE = /\s/;

/**
 * Reads the opening tag that starts at `from` (just after `<script`): where it
 * ends, and its attributes by name. Quotes are respected, so a `>` inside an
 * attribute value does not end the tag, and a name is the whole name:
 * `data-type` is not `type`. One forward pass; `null` when the tag never ends
 * (or a quote never closes).
 */
const readOpeningTag = (
  html: string,
  from: number
): { end: number; attributes: Map<string, string> } | null => {
  const attributes = new Map<string, string>();
  const length = html.length;
  let i = from;

  while (i < length) {
    const char = html[i];
    if (char === '>') return { end: i, attributes };
    if (SPACE.test(char) || char === '/') {
      i++;
      continue;
    }

    const nameStart = i;
    while (
      i < length &&
      !SPACE.test(html[i]) &&
      html[i] !== '=' &&
      html[i] !== '>' &&
      html[i] !== '/'
    ) {
      i++;
    }
    const name = html.slice(nameStart, i).toLowerCase();
    // A stray `=` with no name is skipped by the loop above on the next turn.
    if (name === '') {
      i++;
      continue;
    }

    while (i < length && SPACE.test(html[i])) i++;
    let value = '';
    if (html[i] === '=') {
      i++;
      while (i < length && SPACE.test(html[i])) i++;
      const quote = html[i];
      if (quote === '"' || quote === "'") {
        const close = html.indexOf(quote, i + 1);
        if (close === -1) return null;
        value = html.slice(i + 1, close);
        i = close + 1;
      } else {
        const valueStart = i;
        while (i < length && !SPACE.test(html[i]) && html[i] !== '>') i++;
        value = html.slice(valueStart, i);
      }
    }
    // As in a browser, the first of two equal names counts.
    if (!attributes.has(name)) attributes.set(name, value);
  }
  return null;
};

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

  while (blocks.length < MAX_BLOCKS) {
    SCRIPT_START.lastIndex = position;
    const start = SCRIPT_START.exec(html);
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
