import { MAX_SERVINGS } from './recipe-input';

/** The fewest servings the scaler allows. */
export const MIN_SERVINGS = 1;
/** The most servings the scaler allows (the same limit as the form). */
export const MAX_SCALED_SERVINGS = MAX_SERVINGS;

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
 * `1/2`, `1,500` (thousands), `1.5` or `1,5` (a decimal with one or two
 * digits), `2`, or a lone `½`.
 */
const AMOUNT = String.raw`\d+\s+\d+/\d+|\d+\s*[${GLYPHS}]|\d+/\d+|\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:[.,]\d{1,2})?(?!\d)|[${GLYPHS}]`;

/** The start of a line: an amount, or a range of two (`2-3`, `2 to 3`). */
const LEADING_AMOUNT = new RegExp(
  `^(\\s*)(${AMOUNT})(?:(\\s*[-–—]\\s*|\\s+(?:to|до)\\s+)(${AMOUNT}))?`,
  'iu'
);

/** The number an amount's text stands for, or `null` when it is not one. */
const readAmount = (text: string): number | null => {
  const mixed = /^(\d+)\s+(\d+)\/(\d+)$/.exec(text);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);

  const withGlyph = new RegExp(`^(\\d+)\\s*([${GLYPHS}])$`, 'u').exec(text);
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
  // Someone who wrote 1,5 wants to read 4,5, not 4 ½.
  if (asDecimal) return format(value, 2);

  const whole = Math.floor(value);
  const rest = value - whole;
  if (rest < FRACTION_TOLERANCE) return format(whole, 0);
  if (rest > 1 - FRACTION_TOLERANCE) return format(whole + 1, 0);
  const [near] = FRACTIONS.map(fraction => ({
    ...fraction,
    distance: Math.abs(fraction.value - rest),
  })).sort((a, b) => a.distance - b.distance);
  if (near.distance < FRACTION_TOLERANCE)
    return whole > 0 ? `${whole} ${near.glyph}` : near.glyph;
  return format(value, 2);
};

/** Whether a line starts with an amount that can be scaled. */
export const hasLeadingAmount = (line: string): boolean => {
  const match = LEADING_AMOUNT.exec(line);
  return match !== null && readAmount(match[2]) !== null;
};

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

  const match = LEADING_AMOUNT.exec(line);
  if (!match) return line;
  const [whole, space, first, joiner, second] = match;
  if (line[whole.length] === '%') return line;

  const from = readAmount(first);
  const to = second === undefined ? null : readAmount(second);
  if (from === null || (second !== undefined && to === null)) return line;

  const asDecimal = /^\d+[.,]\d{1,2}$/.test(first);
  const scaled = formatAmount(from * factor, locale, asDecimal);
  const range =
    joiner !== undefined && to !== null
      ? `${joiner}${formatAmount(to * factor, locale, asDecimal)}`
      : '';
  return `${space}${scaled}${range}${line.slice(whole.length)}`;
};
