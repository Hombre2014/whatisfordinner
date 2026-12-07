/**
 * The units an ingredient line can be measured in, as a small closed list.
 * Each unit has one key and the spellings it has in English and Bulgarian
 * (abbreviations with and without the dot, singular and plural). A unit is
 * kept as the author wrote it, only under its standard key: there is no
 * conversion here (a tablespoon is 15 ml in one country and 20 ml in another,
 * and a cup of flour weighs something else than a cup of sugar).
 */

export const UNIT_KEYS = [
  // Mass
  'mg',
  'g',
  'kg',
  'oz',
  'lb',
  // Volume
  'ml',
  'cl',
  'dl',
  'l',
  'tsp',
  'dsp',
  'tbsp',
  'cup',
  'fl_oz',
  'pint',
  'quart',
  'gallon',
  // Length
  'cm',
  'inch',
  // Counted or "by eye"
  'piece',
  'pinch',
  'dash',
  'drop',
  'handful',
  'clove',
  'slice',
  'bunch',
  'sprig',
  'stalk',
  'head',
  'leaf',
  'stick',
  'pod',
  'can',
  'jar',
  'bottle',
  'package',
  'bag',
] as const;

export type UnitKey = (typeof UNIT_KEYS)[number];

export interface UnitDefinition {
  key: UnitKey;
  /** The spellings, in lower case. Punctuation is ignored when matching. */
  en: readonly string[];
  bg: readonly string[];
  /**
   * Whether a line may start with the unit and no number ("pinch of salt",
   * "щипка сол"). A measure such as "g" needs a number in front of it.
   */
  standalone?: boolean;
}

// Spellings that are left out on purpose, because they are ambiguous: `t` and
// `T` (teaspoon or tablespoon, by case), `c` (cup), `in` (a common word) and
// `сл` (people write it for both a tablespoon and a centiliter).
export const UNITS: readonly UnitDefinition[] = [
  {
    key: 'mg',
    en: ['mg', 'milligram', 'milligrams'],
    bg: ['мг', 'милиграм', 'милиграма'],
  },
  {
    key: 'g',
    en: ['g', 'gr', 'gram', 'grams', 'gramme', 'grammes'],
    bg: ['г', 'гр', 'грам', 'грама', 'грамове'],
  },
  {
    key: 'kg',
    en: ['kg', 'kilo', 'kilos', 'kilogram', 'kilograms'],
    bg: ['кг', 'кило', 'килограм', 'килограма'],
  },
  {
    key: 'oz',
    en: ['oz', 'ounce', 'ounces'],
    bg: ['унция', 'унции'],
  },
  {
    key: 'lb',
    en: ['lb', 'lbs', 'pound', 'pounds'],
    bg: ['паунд', 'паунда'],
  },
  {
    key: 'ml',
    en: ['ml', 'milliliter', 'milliliters', 'millilitre', 'millilitres'],
    bg: ['мл', 'милилитър', 'милилитра'],
  },
  {
    key: 'cl',
    en: ['cl', 'centiliter', 'centiliters', 'centilitre', 'centilitres'],
    bg: ['сантилитър', 'сантилитра'],
  },
  {
    key: 'dl',
    en: ['dl', 'deciliter', 'deciliters', 'decilitre', 'decilitres'],
    bg: ['дл', 'децилитър', 'децилитра'],
  },
  {
    key: 'l',
    en: ['l', 'liter', 'liters', 'litre', 'litres'],
    bg: ['л', 'литър', 'литра'],
  },
  {
    key: 'tsp',
    en: ['tsp', 'tsps', 'teaspoon', 'teaspoons'],
    bg: [
      'ч.л.',
      'ч. л.',
      'чл',
      'чаена лъжица',
      'чаени лъжици',
      'чаена лъжичка',
      'лъжичка',
      'лъжички',
    ],
  },
  {
    key: 'dsp',
    en: [
      'dsp',
      'dessertspoon',
      'dessertspoons',
      'dessert spoon',
      'dessert spoons',
    ],
    bg: ['десертна лъжица', 'десертни лъжици', 'дс.л.', 'дс. л.'],
  },
  {
    key: 'tbsp',
    en: ['tbsp', 'tbsps', 'tbs', 'tablespoon', 'tablespoons', 'tbl'],
    bg: [
      'ст.л.',
      'ст. л.',
      'с.л.',
      'с. л.',
      'супена лъжица',
      'супени лъжици',
      'лъжица',
      'лъжици',
    ],
  },
  {
    key: 'cup',
    en: ['cup', 'cups'],
    bg: ['чаша', 'чаши'],
  },
  {
    key: 'fl_oz',
    en: ['fl oz', 'fl. oz.', 'fluid ounce', 'fluid ounces'],
    bg: [],
  },
  {
    key: 'pint',
    en: ['pint', 'pints', 'pt'],
    bg: [],
  },
  {
    key: 'quart',
    en: ['quart', 'quarts', 'qt'],
    bg: [],
  },
  {
    key: 'gallon',
    en: ['gallon', 'gallons', 'gal'],
    bg: [],
  },
  {
    key: 'cm',
    en: ['cm', 'centimeter', 'centimeters', 'centimetre', 'centimetres'],
    bg: ['см', 'сантиметър', 'сантиметра'],
  },
  {
    key: 'inch',
    en: ['inch', 'inches'],
    bg: ['инч', 'инча'],
  },
  {
    key: 'piece',
    en: ['piece', 'pieces', 'pc', 'pcs'],
    bg: ['бр', 'брой', 'броя', 'парче', 'парчета'],
  },
  {
    key: 'pinch',
    en: ['pinch', 'pinches'],
    bg: ['щипка', 'щипки'],
    standalone: true,
  },
  {
    key: 'dash',
    en: ['dash', 'dashes'],
    bg: [],
    standalone: true,
  },
  {
    key: 'drop',
    en: ['drop', 'drops'],
    bg: ['капка', 'капки'],
    standalone: true,
  },
  {
    key: 'handful',
    en: ['handful', 'handfuls'],
    bg: ['шепа', 'шепи'],
    standalone: true,
  },
  {
    key: 'clove',
    en: ['clove', 'cloves'],
    bg: ['скилидка', 'скилидки'],
    standalone: true,
  },
  {
    key: 'slice',
    en: ['slice', 'slices'],
    bg: ['резен', 'резена', 'резенче', 'резенчета', 'филия', 'филии'],
    standalone: true,
  },
  {
    key: 'bunch',
    en: ['bunch', 'bunches'],
    bg: ['връзка', 'връзки'],
    standalone: true,
  },
  {
    key: 'sprig',
    en: ['sprig', 'sprigs'],
    bg: ['клонче', 'клончета'],
    standalone: true,
  },
  {
    key: 'stalk',
    en: ['stalk', 'stalks', 'stem', 'stems'],
    bg: ['стрък', 'стръкове', 'стебло', 'стебла'],
    standalone: true,
  },
  {
    key: 'head',
    en: ['head', 'heads'],
    bg: ['глава', 'глави'],
  },
  {
    key: 'leaf',
    en: ['leaf', 'leaves'],
    bg: ['лист', 'листа'],
    standalone: true,
  },
  {
    key: 'stick',
    en: ['stick', 'sticks'],
    bg: ['пръчка', 'пръчки'],
  },
  {
    key: 'pod',
    en: ['pod', 'pods'],
    bg: ['шушулка', 'шушулки'],
  },
  {
    key: 'can',
    en: ['can', 'cans', 'tin', 'tins'],
    bg: ['консерва', 'консерви', 'кутия', 'кутии'],
  },
  {
    key: 'jar',
    en: ['jar', 'jars'],
    bg: ['буркан', 'буркана', 'бурканче', 'бурканчета'],
  },
  {
    key: 'bottle',
    en: ['bottle', 'bottles'],
    bg: ['бутилка', 'бутилки'],
  },
  {
    key: 'package',
    en: ['package', 'packages', 'packet', 'packets', 'pack', 'packs'],
    bg: ['опаковка', 'опаковки', 'пакет', 'пакета', 'пакетче', 'пакетчета'],
  },
  {
    key: 'bag',
    en: ['bag', 'bags', 'sachet', 'sachets'],
    bg: ['торбичка', 'торбички', 'плик', 'плика'],
  },
];

/** The longest spelling, in words (`fl. oz.` is two, `чаена лъжица` is two). */
const MAX_UNIT_WORDS = 3;

/**
 * Lower case, no dots and commas, one space between words. The same
 * normalization is applied to the spellings above and to the text read.
 */
export const normalizeUnitText = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[.,;:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const LOOKUP: ReadonlyMap<string, UnitDefinition> = new Map(
  UNITS.flatMap(unit =>
    [...unit.en, ...unit.bg].map(
      spelling => [normalizeUnitText(spelling), unit] as const
    )
  )
);

/** The definition of a unit, by its key. */
export const getUnit = (key: UnitKey): UnitDefinition =>
  UNITS.find(unit => unit.key === key) as UnitDefinition;

export interface UnitMatch {
  unit: UnitDefinition;
  /** How many of the given words the unit spelling took. */
  words: number;
}

/**
 * The unit the words start with, preferring the longest spelling
 * (`fl oz` before `fl`), or `null`.
 */
export const findUnit = (words: readonly string[]): UnitMatch | null => {
  for (
    let count = Math.min(MAX_UNIT_WORDS, words.length);
    count >= 1;
    count--
  ) {
    const unit = LOOKUP.get(normalizeUnitText(words.slice(0, count).join(' ')));
    if (unit) return { unit, words: count };
  }
  return null;
};
