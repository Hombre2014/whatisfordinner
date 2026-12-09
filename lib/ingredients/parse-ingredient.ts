import { findUnit, type UnitKey } from './units';

/**
 * Reads one ingredient line such as "1 1/2 cups flour, sifted" or "2-3 ст.л.
 * зехтин (по желание)" into its parts. Our own rules, no library: the lines
 * come from many sites and from the users, in English and Bulgarian, and every
 * part is optional. The function never throws and never gives up the line: when
 * it cannot read a part, the part is empty, and the whole text stays in `name`.
 * Pure; the dictionary lookup of the name is a separate step (`matcher.ts`).
 */

export interface ParsedIngredient {
  /** The amount, or the lower end of a range. `null` when there is none. */
  quantity: number | null;
  /** The upper end of a range such as "2-3". `null` otherwise. */
  quantityMax: number | null;
  /** The unit under its standard key. The amount is kept as written. */
  unit: UnitKey | null;
  /** What the line is about ("flour"). Never empty. */
  name: string;
  /** What else the line says ("sifted", "400 g", "to taste"). */
  note: string | null;
  /** Whether the line says the ingredient is optional. */
  optional: boolean;
}

const MAX_QUANTITY = 1_000_000;

const VULGAR_FRACTIONS: Record<string, string> = {
  '¼': '1/4',
  '½': '1/2',
  '¾': '3/4',
  '⅓': '1/3',
  '⅔': '2/3',
  '⅕': '1/5',
  '⅖': '2/5',
  '⅗': '3/5',
  '⅘': '4/5',
  '⅙': '1/6',
  '⅚': '5/6',
  '⅛': '1/8',
  '⅜': '3/8',
  '⅝': '5/8',
  '⅞': '7/8',
};
const VULGAR = /(\d)?\s*([¼½¾⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])/g;

// A word edge that also works for Cyrillic, where `\b` does not.
const START = String.raw`(?<![\p{L}\p{N}])`;
const END = String.raw`(?![\p{L}\p{N}])`;

const OPTIONAL = new RegExp(
  `${START}(?:optional|optionally|по желание|ако желаете|ако искате)${END}:?`,
  'giu'
);
/** Said at the end of the line about the amount; kept as a note. */
const TRAILING_NOTE = new RegExp(
  String.raw`\s+(?:${[
    'to taste',
    'as needed',
    'as required',
    'for serving',
    'for garnish',
    'for dusting',
    'for frying',
    'по вкус',
    'при нужда',
    'за поднасяне',
    'за украса',
    'за поръсване',
    'за запържване',
  ].join('|')})\s*$`,
  'iu'
);
const APPROXIMATELY = new RegExp(
  String.raw`^(?:about|approx\.?|approximately|around|ca\.?|около|приблизително)${END}\s*|^~\s*`,
  'iu'
);

// A plain number is not taken when a fraction follows it ("1 1/2/3" is not 1).
const NUMBER = String.raw`\d+\s+\d+\/\d+|\d+\/\d+|(?:\d+(?:[.,]\d+)?|[.,]\d+)(?!\s+\d+\/)`;
const RANGE_WORD = String.raw`-|–|—|to|or|до|или`;
// A number must not run on into another digit, a fraction bar, or another
// decimal mark and digit ("1,2,3" is not 1.2 followed by ",3").
const NUMBER_END = String.raw`(?![\d/]|[.,]\d)`;
const QUANTITY_RANGE = new RegExp(
  String.raw`^(${NUMBER})\s*(?:${RANGE_WORD})\s*(${NUMBER})${NUMBER_END}`,
  'iu'
);
const QUANTITY_ONE = new RegExp(`^(${NUMBER})${NUMBER_END}`, 'u');
/** "2% milk", "1-2 % milk": the number says what the food is, not how much. */
// The same number grammar as an amount, so "1½%" (read as "1 1/2%") and ".5%"
// are recognized too.
const PERCENTAGE = new RegExp(
  String.raw`^(?:${NUMBER})(?:\s*(?:${RANGE_WORD})\s*(?:${NUMBER}))?\s*%`,
  'iu'
);
/** The start of a range whose ends could not both be read ("2-1,2,3"). */
const RANGE_START = new RegExp(
  String.raw`^\d[\d.,/]*\s*(?:${RANGE_WORD})\s*\d`,
  'iu'
);
/** "a", "an", "one" in front of a unit: "a pinch of salt". */
const ONE_WORD = new RegExp(
  String.raw`^(?:an?|one|една|един|едно)${END}\s+`,
  'iu'
);
const HALF_WORD = new RegExp(
  String.raw`^(?:half|половин)${END}\s+(?:an?${END}\s+)?`,
  'iu'
);
const LEADING_OF = new RegExp(String.raw`^(?:of|от)${END}\s*`, 'iu');

const toNumber = (text: string): number | null => {
  const clean = text.trim().replace(/\s+/g, ' ');
  let value: number;
  const mixed = /^(\d+) (\d+)\/(\d+)$/.exec(clean);
  const fraction = /^(\d+)\/(\d+)$/.exec(clean);
  if (mixed) {
    value = Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  } else if (fraction) {
    value = Number(fraction[1]) / Number(fraction[2]);
  } else {
    value = Number(clean.replace(',', '.'));
  }
  if (!Number.isFinite(value) || value <= 0 || value > MAX_QUANTITY) {
    return null;
  }
  const rounded = Math.round(value * 1000) / 1000;
  // "1/10000" is above zero but rounds to 0; it stays in the name instead.
  return rounded > 0 ? rounded : null;
};

/** The text with the notes taken out of it, and the notes. */
const splitNotes = (text: string) => {
  const notes: string[] = [];

  // Anything in parentheses: "(400 g)", "(about 1 cup)".
  let head = text;
  for (;;) {
    const inner = /\(([^()]*)\)/.exec(head);
    if (!inner) break;
    const note = inner[1].trim();
    if (note !== '') notes.push(note);
    head = `${head.slice(0, inner.index)} ${head.slice(inner.index + inner[0].length)}`;
  }

  // Everything after the first comma that is not inside a number ("1,5 kg").
  const comma = [...head.matchAll(/,/g)].find(match => {
    const before = head.charAt(match.index - 1);
    const after = head.charAt(match.index + 1);
    return !(/\d/.test(before) && /\d/.test(after));
  });
  if (comma) {
    const rest = head.slice(comma.index + 1).trim();
    if (rest !== '') notes.push(rest);
    head = head.slice(0, comma.index);
  }

  const trailing = TRAILING_NOTE.exec(head);
  if (trailing) {
    notes.push(trailing[0].trim());
    head = head.slice(0, trailing.index);
  }
  return { head: head.trim(), notes };
};

/** Characters that may begin a name without being part of it. */
const LEADING_JUNK = /[\s,;:\-–—*•]/u;
/** Characters that may end a name without being part of it. */
const TRAILING_JUNK = /[\s,;:.\-–—]/u;

/**
 * Trims the punctuation at both ends of a name. A loop instead of a regex:
 * a trailing `+$` pattern backtracks quadratically on long input. A leading
 * dot stays when a digit follows it (".5% milk" starts with the amount).
 */
const tidyName = (text: string): string => {
  const collapsed = text.replace(/\s+/g, ' ').trim();
  let start = 0;
  while (
    start < collapsed.length &&
    (LEADING_JUNK.test(collapsed[start]) ||
      (collapsed[start] === '.' && !/\d/.test(collapsed[start + 1] ?? '')))
  ) {
    start++;
  }
  let end = collapsed.length;
  while (end > start && TRAILING_JUNK.test(collapsed[end - 1])) end--;
  return collapsed.slice(start, end);
};

/** Reads the amount at the start: a number, a range, or "a" / "half". */
const readQuantity = (
  text: string
): {
  quantity: number | null;
  quantityMax: number | null;
  rest: string;
  word: boolean;
} => {
  const none = { quantity: null, quantityMax: null, rest: text, word: false };
  if (PERCENTAGE.test(text)) return none;

  const range = QUANTITY_RANGE.exec(text);
  if (range) {
    const low = toNumber(range[1]);
    const high = toNumber(range[2]);
    if (low !== null && high !== null) {
      return {
        quantity: low,
        quantityMax: high > low ? high : null,
        rest: text.slice(range[0].length),
        word: false,
      };
    }
  }
  // A broken range is not an amount followed by more text.
  if (RANGE_START.test(text)) return none;
  const one = QUANTITY_ONE.exec(text);
  if (one) {
    const value = toNumber(one[1]);
    if (value !== null) {
      return {
        quantity: value,
        quantityMax: null,
        rest: text.slice(one[0].length),
        word: false,
      };
    }
  }
  const half = HALF_WORD.exec(text);
  if (half) {
    return {
      quantity: 0.5,
      quantityMax: null,
      rest: text.slice(half[0].length),
      word: true,
    };
  }
  const a = ONE_WORD.exec(text);
  if (a) {
    return {
      quantity: 1,
      quantityMax: null,
      rest: text.slice(a[0].length),
      word: true,
    };
  }
  return none;
};

/** Reads one ingredient line. See the file comment. */
export const parseIngredientLine = (line: string): ParsedIngredient => {
  const original = tidyName(line);
  const fallback: ParsedIngredient = {
    quantity: null,
    quantityMax: null,
    unit: null,
    name: original === '' ? line.trim() : original,
    note: null,
    optional: false,
  };

  let text = line
    .normalize('NFC')
    .replace(/[   ]/g, ' ')
    .replace(VULGAR, (_match, digit: string | undefined, fraction: string) =>
      digit
        ? `${digit} ${VULGAR_FRACTIONS[fraction]}`
        : VULGAR_FRACTIONS[fraction]
    )
    .replace(/\s+/g, ' ')
    .replace(/^[\s*•·\-–—]+/u, '')
    .trim();

  const optional = new RegExp(OPTIONAL.source, OPTIONAL.flags).test(text);
  if (optional) text = text.replace(OPTIONAL, ' ');

  const { head, notes } = splitNotes(text);
  let rest = head.replace(APPROXIMATELY, '').trim();
  if (rest === '') return { ...fallback, optional };

  const read = readQuantity(rest);
  let quantity = read.quantity;
  rest = read.rest.replace(/^-(?=\p{L})/u, '').trim();

  let unit: UnitKey | null = null;
  if (rest !== '') {
    const words = rest.split(' ');
    const match = findUnit(words);
    // A unit with no number in front ("pinch of salt") is only read for the
    // units that are said that way, and a word such as "a" or "half" only
    // counts as an amount in front of a unit.
    const allowed =
      match !== null &&
      (read.quantity !== null && !read.word
        ? true
        : match.unit.standalone === true ||
          (read.word && read.quantity !== null));
    // The unit must leave something to be the name of the ingredient.
    if (match && allowed && words.length > match.words) {
      unit = match.unit.key;
      rest = words.slice(match.words).join(' ');
    }
  }
  if (read.word && unit === null) {
    // "a" or "half" was just a word of the name ("a la carte", "half-and-half").
    quantity = null;
    rest = head.replace(APPROXIMATELY, '').trim();
  }
  rest = rest.replace(LEADING_OF, '');

  const name = tidyName(rest);
  if (name === '') return { ...fallback, optional };

  return {
    quantity,
    quantityMax: quantity === null ? null : read.quantityMax,
    unit,
    name,
    note: notes.length > 0 ? notes.join('; ') : null,
    optional,
  };
};
