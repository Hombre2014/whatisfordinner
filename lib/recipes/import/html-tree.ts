/**
 * A small element tree for pages that mark up their data inline (RDFa and
 * microdata). It is built in one forward pass over the untrusted page, with
 * limits on size and depth, and it only keeps what the importer reads: element
 * names, their attributes and their text. Scripts and styles are dropped, and
 * some elements close each other the way a browser closes them, so a list
 * item that is not closed does not swallow the next one.
 */

import { readOpeningTag } from './html-tag';

/** Limits so a hostile page cannot make the tree too large or too deep. */
const MAX_ELEMENTS = 20000;
const MAX_DEPTH = 64;

export interface HtmlElement {
  kind: 'element';
  name: string;
  attributes: Map<string, string>;
  children: HtmlNode[];
}

export interface HtmlText {
  kind: 'text';
  /** Raw text as it appears in the page: entities are not decoded yet. */
  value: string;
}

export type HtmlNode = HtmlElement | HtmlText;

/** Elements that never have content, so they never need a closing tag. */
const VOID_ELEMENTS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);

/** Elements whose content is code or styling, not text the user reads. */
const DROPPED_CONTENT = new Set(['script', 'style']);
const DROPPED_END = new Map<string, RegExp>([
  ['script', /<\/script\s*>/gi],
  ['style', /<\/style\s*>/gi],
]);

/**
 * How a start tag closes an open element, as the HTML parsing rules say. The
 * search goes down the stack from the top, so it finds the nearest open
 * element in `closes` even when other elements (a `p`, a `span`) are open
 * above it; it stops at a `scope` element, so a nested list keeps its own
 * items. Only these names have rules; any other element is closed by its end
 * tag. A `Map`, not an object, so a name such as `constructor` is never
 * mistaken for an inherited property.
 */
interface ImpliedClose {
  closes: ReadonlySet<string>;
  scope: ReadonlySet<string>;
}
const IMPLIED_CLOSE = new Map<string, ImpliedClose>([
  [
    'li',
    {
      closes: new Set(['li']),
      scope: new Set(['ul', 'ol', 'menu', 'table', 'td', 'th']),
    },
  ],
  ['dt', { closes: new Set(['dt', 'dd']), scope: new Set(['dl']) }],
  ['dd', { closes: new Set(['dt', 'dd']), scope: new Set(['dl']) }],
  [
    'td',
    {
      closes: new Set(['td', 'th']),
      scope: new Set(['tr', 'table', 'tbody', 'thead', 'tfoot']),
    },
  ],
  [
    'th',
    {
      closes: new Set(['td', 'th']),
      scope: new Set(['tr', 'table', 'tbody', 'thead', 'tfoot']),
    },
  ],
  [
    'tr',
    {
      closes: new Set(['tr']),
      scope: new Set(['table', 'tbody', 'thead', 'tfoot']),
    },
  ],
  [
    'option',
    {
      closes: new Set(['option']),
      scope: new Set(['select', 'datalist', 'optgroup']),
    },
  ],
]);

/** A new block element closes an open paragraph, unless a table or button is in between. */
const PARAGRAPH = new Set(['p']);
const PARAGRAPH_SCOPE = new Set([
  'table',
  'td',
  'th',
  'caption',
  'button',
  'template',
  'object',
  'marquee',
]);

/** Block elements that end an open paragraph. */
const ENDS_PARAGRAPH = new Set([
  'address',
  'article',
  'aside',
  'blockquote',
  'div',
  'dl',
  'footer',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'header',
  'hr',
  'ol',
  'p',
  'section',
  'table',
  'ul',
]);

const LETTER = /[a-z]/i;
const NAME_CHAR = /[a-z0-9:-]/i;

/**
 * Reads the page into a tree and returns its root element (named `#root`).
 * Stops reading when a limit is reached, so the tree holds at most what fits
 * in the limits; a page with a broken tag keeps what came before the break.
 */
export const parseHtmlTree = (html: string): HtmlElement => {
  const root: HtmlElement = {
    kind: 'element',
    name: '#root',
    attributes: new Map(),
    children: [],
  };
  const stack: HtmlElement[] = [root];
  let elements = 0;
  let position = 0;

  const top = (): HtmlElement => stack[stack.length - 1];

  const addText = (value: string): void => {
    if (value === '') return;
    top().children.push({ kind: 'text', value });
  };

  /**
   * Closes the nearest open element named in `names` and everything above it,
   * unless a `scope` element is met first (then nothing is closed).
   */
  const closeNearest = (
    names: ReadonlySet<string>,
    scope: ReadonlySet<string>
  ): void => {
    for (let index = stack.length - 1; index > 0; index--) {
      const open = stack[index].name;
      if (names.has(open)) {
        stack.length = index;
        return;
      }
      if (scope.has(open)) return;
    }
  };

  const closeElement = (name: string): void => {
    for (let index = stack.length - 1; index > 0; index--) {
      if (stack[index].name === name) {
        stack.length = index;
        return;
      }
    }
    // An end tag with no open element is ignored, as a browser does.
  };

  const openElement = (
    name: string,
    attributes: Map<string, string>,
    selfClosing: boolean
  ): void => {
    const implied = IMPLIED_CLOSE.get(name);
    if (implied) closeNearest(implied.closes, implied.scope);
    if (ENDS_PARAGRAPH.has(name)) closeNearest(PARAGRAPH, PARAGRAPH_SCOPE);

    const element: HtmlElement = {
      kind: 'element',
      name,
      attributes,
      children: [],
    };
    top().children.push(element);
    elements++;

    if (VOID_ELEMENTS.has(name) || selfClosing) return;
    if (stack.length < MAX_DEPTH) stack.push(element);
  };

  while (position < html.length && elements < MAX_ELEMENTS) {
    const open = html.indexOf('<', position);
    if (open === -1) {
      addText(html.slice(position));
      break;
    }
    addText(html.slice(position, open));
    position = open;

    if (html.startsWith('<!--', open)) {
      const end = html.indexOf('-->', open + 4);
      if (end === -1) break;
      position = end + 3;
      continue;
    }

    const next = html.charAt(open + 1);
    if (next === '/') {
      const end = html.indexOf('>', open + 2);
      if (end === -1) break;
      closeElement(
        html
          .slice(open + 2, end)
          .trim()
          .toLowerCase()
      );
      position = end + 1;
      continue;
    }
    if (next === '!' || next === '?') {
      const end = html.indexOf('>', open + 2);
      if (end === -1) break;
      position = end + 1;
      continue;
    }
    if (!LETTER.test(next)) {
      // A `<` that is only text, such as "1 < 2".
      addText('<');
      position = open + 1;
      continue;
    }

    let nameEnd = open + 1;
    while (nameEnd < html.length && NAME_CHAR.test(html[nameEnd])) nameEnd++;
    const name = html.slice(open + 1, nameEnd).toLowerCase();

    const tag = readOpeningTag(html, nameEnd);
    if (!tag) break;
    position = tag.end + 1;
    const selfClosing = html[tag.end - 1] === '/';
    openElement(name, tag.attributes, selfClosing);

    if (DROPPED_CONTENT.has(name) && !selfClosing) {
      // The content is skipped up to its end tag, without reading it as markup.
      const close = DROPPED_END.get(name);
      if (!close) break;
      close.lastIndex = position;
      const match = close.exec(html);
      if (!match) break;
      position = match.index + match[0].length;
      closeElement(name);
    }
  }
  return root;
};
