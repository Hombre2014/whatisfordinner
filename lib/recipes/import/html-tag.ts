/**
 * Reading the opening tag of an element in a page's text without an HTML
 * parser. Pages are untrusted, so this is one forward pass.
 */

const SPACE = /\s/;

/**
 * Reads the opening tag that starts at `from` (just after the tag name, such as `<script`): where it
 * ends, and its attributes by name. Quotes are respected, so a `>` inside an
 * attribute value does not end the tag, and a name is the whole name:
 * `data-type` is not `type`. One forward pass; `null` when the tag never ends
 * (or a quote never closes).
 */
export const readOpeningTag = (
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

const HTML_START = /<html\b/i;
const LANGUAGE_TAG = /^[a-z]{2,3}(?:[-_][a-z0-9]+)*$/i;

/**
 * The language the page says it is in: the `lang` attribute of its `<html>`
 * element (or `xml:lang`, which XHTML pages use), such as `bg-BG`. The name is
 * read whole, so `data-lang` is not `lang`. `null` when there is none or it
 * does not look like a language code.
 */
export const readHtmlLanguage = (html: string): string | null => {
  const start = HTML_START.exec(html);
  if (!start) return null;
  const tag = readOpeningTag(html, start.index + start[0].length);
  if (!tag) return null;

  const value = (
    tag.attributes.get('lang') ??
    tag.attributes.get('xml:lang') ??
    ''
  ).trim();
  return LANGUAGE_TAG.test(value) ? value : null;
};
