/**
 * Reading the opening tag of an element in a page's text without an HTML
 * parser. Pages are untrusted, so this is one forward pass.
 */

const SPACE = /\s/;

/**
 * Reads the opening tag that starts at `from` (just after the tag name, such
 * as `<script`): where it ends, and its attributes by name. Quotes are
 * respected, so a `>` inside an attribute value does not end the tag, and a
 * name is the whole name: `data-type` is not `type`. One forward pass; `null`
 * when the tag never ends (or a quote never closes). With `collect` off only
 * the end is wanted and no attributes are kept.
 */
export const readOpeningTag = (
  html: string,
  from: number,
  collect = true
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
        if (collect) value = html.slice(i + 1, close);
        i = close + 1;
      } else {
        const valueStart = i;
        while (i < length && !SPACE.test(html[i]) && html[i] !== '>') i++;
        if (collect) value = html.slice(valueStart, i);
      }
    }
    // As in a browser, the first of two equal names counts.
    if (collect && !attributes.has(name)) attributes.set(name, value);
  }
  return null;
};

/** Elements whose content is text, not markup: tags inside it are not tags. */
const RAW_TEXT_END: Record<string, RegExp> = {
  script: /<\/script\b/gi,
  style: /<\/style\b/gi,
  textarea: /<\/textarea\b/gi,
  title: /<\/title\b/gi,
};
const LETTER = /[a-z]/i;
const NAME_CHAR = /[a-z0-9:-]/i;

/**
 * Finds the next opening tag called `name` (`script`, `meta`, `html`...) at or
 * after `from`, the way a browser would see it: tags are walked in order, so
 * text inside an HTML comment, inside a quoted attribute value (`title="<!--"`)
 * or inside a raw-text element (`<style>`, `<textarea>`...) never counts. Gives
 * where the tag starts and where its name ends (the place to start reading
 * attributes from). Call again with a larger `from` for the next one; each call
 * moves forward only, so the whole search is linear. `null` when there is no
 * more, or when something never ends (a comment, a tag or a quote).
 */
export const findOpeningTag = (
  html: string,
  name: string,
  from = 0
): { index: number; nameEnd: number } | null => {
  let position = from;

  for (;;) {
    const open = html.indexOf('<', position);
    if (open === -1) return null;

    if (html.startsWith('<!--', open)) {
      // `-->` is looked for from the third character, so `<!-->` and `<!--->`
      // are the empty comments they are in a browser.
      const end = html.indexOf('-->', open + 2);
      if (end === -1) return null;
      position = end + 3;
      continue;
    }

    const next = html.charAt(open + 1);
    if (LETTER.test(next)) {
      let nameEnd = open + 1;
      while (nameEnd < html.length && NAME_CHAR.test(html[nameEnd])) nameEnd++;
      const tagName = html.slice(open + 1, nameEnd).toLowerCase();
      if (tagName === name) return { index: open, nameEnd };

      // Some other tag: step over it, quotes included.
      const tag = readOpeningTag(html, nameEnd, false);
      if (!tag) return null;
      position = tag.end + 1;

      const rawEnd = RAW_TEXT_END[tagName];
      if (rawEnd) {
        rawEnd.lastIndex = position;
        const close = rawEnd.exec(html);
        if (!close) return null;
        position = close.index;
      }
      continue;
    }

    if (next === '/' || next === '!' || next === '?') {
      // An end tag, a doctype or an instruction: nothing to read, skip it.
      const end = html.indexOf('>', open + 1);
      if (end === -1) return null;
      position = end + 1;
      continue;
    }

    // A `<` that is only text, such as "1 < 2".
    position = open + 1;
  }
};

const LANGUAGE_TAG = /^[a-z]{2,3}(?:[-_][a-z0-9]+)*$/i;

/**
 * The language the page says it is in: the `lang` attribute of its `<html>`
 * element (or `xml:lang`, which XHTML pages use), such as `bg-BG`. The name is
 * read whole, so `data-lang` is not `lang`. `null` when there is none or it
 * does not look like a language code.
 */
export const readHtmlLanguage = (html: string): string | null => {
  const start = findOpeningTag(html, 'html');
  if (!start) return null;
  const tag = readOpeningTag(html, start.nameEnd);
  if (!tag) return null;

  const value = (
    tag.attributes.get('lang') ??
    tag.attributes.get('xml:lang') ??
    ''
  ).trim();
  return LANGUAGE_TAG.test(value) ? value : null;
};
