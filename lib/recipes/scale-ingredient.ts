import { MAX_SERVINGS } from './recipe-input';

/** The fewest servings the scaler allows. */
export const MIN_SERVINGS = 1;
/** The most servings the scaler allows (the same limit as the form). */
export { MAX_SERVINGS as MAX_SCALED_SERVINGS } from './recipe-input';

/**
 * The number of servings in a stored yield such as `"4"`, `"4 servings"` or
 * `"Serves 4-6"` (the first whole number), or `null` when there is none or it
 * is outside what the form accepts. The scaler needs it as its starting point.
 */
export const parseServings = (yieldText: string | null): number | null => {
  const first = /\d+/.exec(yieldText ?? '')?.[0];
  if (first === undefined) return null;
  const servings = Number(first);
  return servings >= MIN_SERVINGS && servings <= MAX_SERVINGS ? servings : null;
};

/** The single-character fractions that appear in recipes. */
const GLYPH_VALUES: Record<string, number> = {
  '½': 1 / 2,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
  '¼': 1 / 4,
  '¾': 3 / 4,
  '⅛': 1 / 8,
  '⅜': 3 / 8,
  '⅝': 5 / 8,
  '⅞': 7 / 8,
};
const GLYPHS = Object.keys(GLYPH_VALUES).join('');

/** The fractions a scaled amount is rounded to, as glyphs. */
const FRACTIONS = Object.entries(GLYPH_VALUES).map(([glyph, value]) => ({
  glyph,
  value,
}));

/** How close an amount must be to a fraction to be written as one. */
const FRACTION_TOLERANCE = 0.04;

/**
 * One amount, tried from the most specific form to the least: `1 1/2`, `1½`,
 * `1/2`, `1,500` (thousands), `1.125` (a dot and any digits) or `1,5` (a
 * comma and one or two digits), `2`, or a lone `½`.
 *
 * An amount must end where its token ends. The lookahead at the end refuses to
 * stop in the middle of a number, or before a fraction that the number could
 * have been part of: without it `1.125` would match as `1` and its rest would
 * be left behind (`2.125` for double, not `2.25`), and `1/2.5` would match as
 * `1/2`, or as `1` before a `/2.5`. A line that starts with something this
 * does not read whole (`1,5555`, `1,2,3`, `1/2.5`, `1 1/2.5`, `1½.5`) is left
 * unchanged. Complete forms such as `1 1/2` and `1½` match their own
 * alternatives first, so they are not affected.
 */
const AMOUNT = String.raw`(?:\d+\s+\d+/\d+|\d+\s*[${GLYPHS}]|\d+/\d+|\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+|,\d{1,2})?|[${GLYPHS}])(?![.,]?\d|/\d|\s*[${GLYPHS}]|\s+\d+/\d)`;

/** The start of a line: an amount, or a range of two (`2-3`, `2 to 3`). */
const LEADING_AMOUNT = new RegExp(
  String.raw`^(\s*)(${AMOUNT})(?:(\s*[-–—]\s*|\s+(?:to|до)\s+)(${AMOUNT}))?`,
  'iu'
);

/** The number an amount's text stands for, or `null` when it is not one. */
const readAmount = (text: string): number | null => {
  const mixed = /^(\d+)\s+(\d+)\/(\d+)$/.exec(text);
  if (mixed) {
    // `1 1/0` is not an amount; without this it would scale to infinity.
    return Number(mixed[3]) === 0
      ? null
      : Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  }

  const withGlyph = new RegExp(String.raw`^(\d+)\s*([${GLYPHS}])$`, 'u').exec(
    text
  );
  if (withGlyph) return Number(withGlyph[1]) + GLYPH_VALUES[withGlyph[2]];

  const fraction = /^(\d+)\/(\d+)$/.exec(text);
  if (fraction) {
    return Number(fraction[2]) === 0
      ? null
      : Number(fraction[1]) / Number(fraction[2]);
  }

  if (text in GLYPH_VALUES) return GLYPH_VALUES[text];
  if (/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(text)) {
    return Number(text.replaceAll(',', ''));
  }
  const number = Number(text.replace(',', '.'));
  return Number.isFinite(number) ? number : null;
};

/**
 * An amount as people write it in a kitchen: a fraction glyph for small
 * amounts that are close to one (`1 ½`), otherwise a plain number with the
 * decimal mark of the page language. An amount that was written as a decimal
 * stays a decimal. Large amounts are rounded, since nobody weighs 187.5 g.
 */
const formatAmount = (
  value: number,
  locale: string,
  asDecimal: boolean
): string => {
  const format = (number: number, maximumFractionDigits: number) =>
    new Intl.NumberFormat(locale, {
      maximumFractionDigits,
      useGrouping: false,
    }).format(number);

  if (value >= 100) return format(value, 0);
  if (value >= 10) return format(value, 1);

  // A small amount keeps two significant digits (`0.031`), so scaling 1/8
  // down never shows `0` for something that is still in the recipe.
  const small = (number: number) =>
    new Intl.NumberFormat(locale, {
      maximumSignificantDigits: 2,
      useGrouping: false,
    }).format(number);

  // Someone who wrote 1,5 wants to read 4,5, not 4 ½.
  if (asDecimal) return value < 1 ? small(value) : format(value, 2);

  const whole = Math.floor(value);
  const rest = value - whole;
  // Near a whole number it is rounded, but never down to zero.
  if (rest < FRACTION_TOLERANCE && whole > 0) return format(whole, 0);
  if (rest > 1 - FRACTION_TOLERANCE) return format(whole + 1, 0);
  const [near] = FRACTIONS.map(fraction => ({
    ...fraction,
    distance: Math.abs(fraction.value - rest),
  })).sort((a, b) => a.distance - b.distance);
  if (near.distance < FRACTION_TOLERANCE)
    return whole > 0 ? `${whole} ${near.glyph}` : near.glyph;
  return value < 1 ? small(value) : format(value, 2);
};

/** Whether an amount was written with a decimal mark (`1.5`, `1,5`). */
const isDecimal = (amount: string): boolean => /^\d+[.,]\d+$/.test(amount);

/** The scalable amount at the start of a line, and where it ends. */
type LeadingAmount = {
  /** White space before the amount. */
  space: string;
  /** The amount as written; for a range, the first end. */
  first: string;
  /** The text between the ends of a range (`-`, ` to `), when there is one. */
  joiner: string | undefined;
  /** The second end of a range as written, when there is one. */
  second: string | undefined;
  from: number;
  /** The second end of a range, or `null`. */
  to: number | null;
  /** The length of the text the amount (or range) takes up. */
  length: number;
};

/**
 * Reads the amount a line starts with, or `null` when the line has none that
 * can be scaled: no number, a number that cannot be read, or a percentage
 * (`100% juice`, `100 % juice`; 100 % stays 100 % for any number of servings).
 */
const readLeadingAmount = (line: string): LeadingAmount | null => {
  const match = LEADING_AMOUNT.exec(line);
  if (!match) return null;
  const [whole, space, first, joiner, second] = match;
  const rest = line.slice(whole.length);
  if (/^\s*%/.test(rest)) return null;
  // A range whose second end cannot be read (`1-1,5555 kg`) must not be
  // scaled at its first end only: the optional range group gave up, so the
  // line would come back as `2-1,5555 kg`.
  if (
    second === undefined &&
    (new RegExp(String.raw`^\s*[-–—]\s*[\d${GLYPHS}]`, 'u').test(rest) ||
      /^\s+(?:to|до)\s+\d/iu.test(rest))
  ) {
    return null;
  }

  const from = readAmount(first);
  const to = second === undefined ? null : readAmount(second);
  if (from === null || (second !== undefined && to === null)) return null;
  return { space, first, joiner, second, from, to, length: whole.length };
};

/** Whether a line starts with an amount that can be scaled. */
export const hasLeadingAmount = (line: string): boolean =>
  readLeadingAmount(line) !== null;

/**
 * The ingredient line with its leading amount multiplied by `factor` (a range
 * such as `2-3` has both ends scaled). The rest of the line is kept as
 * written. A line that does not start with an amount (`salt to taste`), or
 * whose amount is a percentage (`100% juice`), comes back unchanged, and so
 * does any line when the factor is 1.
 */
export const scaleIngredientLine = (
  line: string,
  factor: number,
  locale: string
): string => {
  if (factor === 1 || !Number.isFinite(factor) || factor <= 0) return line;

  const amount = readLeadingAmount(line);
  if (!amount) return line;
  const { space, first, joiner, second, from, to, length } = amount;

  // Each end keeps its own style: `1-1.5` doubles to `2-3`, with the decimal
  // end staying a decimal, and `1.5-2` to `3-4`.
  const scaled = formatAmount(from * factor, locale, isDecimal(first));
  const range =
    joiner !== undefined && second !== undefined && to !== null
      ? `${joiner}${formatAmount(to * factor, locale, isDecimal(second))}`
      : '';
  return `${space}${scaled}${range}${line.slice(length)}`;
};
