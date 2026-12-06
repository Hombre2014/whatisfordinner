/**
 * Turning text from a web page into plain text. Imported pages are untrusted:
 * the result is only ever rendered as text by React, and tags are removed here
 * so they do not show up as letters either.
 */

import { readOpeningTag } from './html-tag';

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  AMP: '&',
  lt: '<',
  LT: '<',
  gt: '>',
  GT: '>',
  quot: '"',
  QUOT: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  deg: '°',
  frac12: '½',
  frac14: '¼',
  frac34: '¾',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  times: '×',
  eacute: 'é',
  Eacute: 'É',
  egrave: 'è',
  Egrave: 'È',
  agrave: 'à',
  Agrave: 'À',
  ccedil: 'ç',
  Ccedil: 'Ç',
  ntilde: 'ñ',
  Ntilde: 'Ñ',
  ouml: 'ö',
  Ouml: 'Ö',
  uuml: 'ü',
  Uuml: 'Ü',
  auml: 'ä',
  Auml: 'Ä',
};

/**
 * HTML entity names are case-sensitive (`&eacute;` is é, `&Eacute;` is É), and
 * only the names listed here count: an inherited property such as
 * `constructor` is not an entity.
 */
const namedEntity = (name: string): string | undefined =>
  Object.hasOwn(NAMED_ENTITIES, name) ? NAMED_ENTITIES[name] : undefined;

/** Replaces `&amp;`, `&#39;` and `&#x27;` style entities by their characters. */
export const decodeEntities = (text: string): string =>
  text.replace(
    /&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z][a-z0-9]{1,10}));/gi,
    (match, decimal?: string, hex?: string, name?: string) => {
      if (name !== undefined) return namedEntity(name) ?? match;
      const code = decimal !== undefined ? Number(decimal) : parseInt(hex!, 16);
      // Control characters and anything past Unicode are not text.
      return code >= 32 &&
        code <= 0x10ffff &&
        !(code >= 0xd800 && code <= 0xdfff)
        ? String.fromCodePoint(code)
        : match;
    }
  );

/** The inside of a tag that ends a line: `<br>`, `<br/>`, `</p>`, `</li>`... */
const LINE_BREAK_TAG = /^(?:br\s*\/?|\/\s*(?:p|li|div|h[1-6]|tr)\s*)$/i;
/** What may follow `<` for it to start a tag. Otherwise it is text (`< 1`). */
const TAG_START = /[a-z/!?]/i;

/**
 * Removes the tags (line-ending ones become line breaks) and keeps every `<`
 * that is not the start of a tag, so "Use < 1 tsp salt; cook > 10 min" stays
 * whole. One forward pass: a pattern like `<[^>]*>` would search to the end of
 * the text from every `<`, which takes seconds on a long run of `<` and
 * would keep the server busy on one hostile recipe.
 */
const stripTags = (value: string): string => {
  let result = '';
  let copied = 0;
  let from = 0;

  for (;;) {
    const open = value.indexOf('<', from);
    if (open === -1) break;

    // A closed comment goes whole, before any tag is read: what is inside it
    // (a `>`, an odd quote) is not markup. `-->` is looked for from the third
    // character, so `<!-->` is an empty comment. One that never closes is
    // left as text, like a tag that never ends.
    if (value.startsWith('<!--', open)) {
      const end = value.indexOf('-->', open + 2);
      if (end === -1) break;
      result += value.slice(copied, open);
      copied = from = end + 3;
      continue;
    }

    if (!TAG_START.test(value.charAt(open + 1))) {
      from = open + 1;
      continue;
    }
    // The end of the tag is the first `>` outside a quoted attribute value:
    // in `<b title="a > b">` the quoted `>` belongs to the value.
    const tag = readOpeningTag(value, open + 1, false);
    // No end means no later tag can end either: the rest is text.
    if (!tag) break;
    const close = tag.end;

    result += value.slice(copied, open);
    if (LINE_BREAK_TAG.test(value.slice(open + 1, close).trim())) {
      result += '\n';
    }
    copied = from = close + 1;
  }
  return result + value.slice(copied);
};

/**
 * The lines of a text that may hold HTML: line-ending tags become line breaks,
 * other tags are removed, entities are decoded and spaces are collapsed. Blank
 * lines are dropped.
 */
export const htmlToLines = (value: string): string[] =>
  decodeEntities(stripTags(value))
    .split(/\r\n|\n|\r/)
    .map(line => line.replace(/\s+/g, ' ').trim())
    .filter(line => line !== '');

/** One line of plain text (line breaks become spaces). */
export const htmlToText = (value: string): string =>
  htmlToLines(value).join(' ');
