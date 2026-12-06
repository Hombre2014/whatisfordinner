/**
 * Turning text from a web page into plain text. Imported pages are untrusted:
 * the result is only ever rendered as text by React, and tags are removed here
 * so they do not show up as letters either.
 */

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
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
  egrave: 'è',
  agrave: 'à',
  ccedil: 'ç',
  ntilde: 'ñ',
  ouml: 'ö',
  uuml: 'ü',
  auml: 'ä',
};

/** Replaces `&amp;`, `&#39;` and `&#x27;` style entities by their characters. */
export const decodeEntities = (text: string): string =>
  text.replace(
    /&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z][a-z0-9]{1,10}));/gi,
    (match, decimal?: string, hex?: string, name?: string) => {
      if (name !== undefined)
        return NAMED_ENTITIES[name.toLowerCase()] ?? match;
      const code = decimal !== undefined ? Number(decimal) : parseInt(hex!, 16);
      // Control characters and anything past Unicode are not text.
      return code >= 32 &&
        code <= 0x10ffff &&
        !(code >= 0xd800 && code <= 0xdfff)
        ? String.fromCodePoint(code)
        : match;
    }
  );

/**
 * The lines of a text that may hold HTML: line-ending tags become line breaks,
 * other tags are removed, entities are decoded and spaces are collapsed. Blank
 * lines are dropped.
 */
export const htmlToLines = (value: string): string[] =>
  decodeEntities(
    value
      .replace(/<\s*br\s*\/?>|<\/\s*(?:p|li|div|h[1-6]|tr)\s*>/gi, '\n')
      .replace(/<[^>]*>/g, '')
  )
    .split(/\r\n|\n|\r/)
    .map(line => line.replace(/\s+/g, ' ').trim())
    .filter(line => line !== '');

/** One line of plain text (line breaks become spaces). */
export const htmlToText = (value: string): string =>
  htmlToLines(value).join(' ');
