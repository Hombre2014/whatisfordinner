/**
 * Guesses which equipment a recipe needs from its text, in English and
 * Bulgarian. It is used for imported and existing recipes; the user can change
 * the result in the recipe form, so it favors clear words over clever ones.
 */

import { equipmentKeysOf, type EquipmentKey } from './catalog';

interface Words {
  /** English words or phrases, matched whole (a plural `s` is allowed). */
  en: readonly string[];
  /** Bulgarian stems, matched at the start of a word (endings vary). */
  bg: readonly string[];
}

/** Checked in this order; a match is removed, so later ones cannot reuse it. */
const WORDS: readonly (readonly [EquipmentKey | null, Words])[] = [
  // A Dutch oven is a pot, not an oven.
  [null, { en: ['dutch oven'], bg: [] }],
  [
    'air-fryer',
    {
      en: ['air fryer', 'airfryer', 'air fry', 'air frying'],
      bg: [
        'еър фрайър',
        'еърфрайър',
        'въздушен фритюрник',
        'въздушния фритюрник',
        'въздушният фритюрник',
      ],
    },
  ],
  [
    'pressure-cooker',
    {
      en: ['pressure cooker', 'instant pot'],
      bg: ['тенджера под налягане'],
    },
  ],
  [
    'slow-cooker',
    {
      en: ['slow cooker', 'crockpot', 'crock pot'],
      bg: ['уред за бавно готвене'],
    },
  ],
  ['rice-cooker', { en: ['rice cooker'], bg: ['оризоварк'] }],
  [
    'bread-maker',
    { en: ['bread maker', 'bread machine'], bg: ['хлебопекарн'] },
  ],
  ['waffle-iron', { en: ['waffle iron', 'waffle maker'], bg: ['гофретник'] }],
  ['deep-fryer', { en: ['deep fryer', 'deep fat fryer'], bg: ['фритюрник'] }],
  [
    'food-processor',
    { en: ['food processor'], bg: ['кухненски робот', 'кухненския робот'] },
  ],
  [
    'blender',
    { en: ['blender', 'immersion blender'], bg: ['блендер', 'пасатор'] },
  ],
  ['mixer', { en: ['mixer'], bg: ['миксер'] }],
  ['microwave', { en: ['microwave'], bg: ['микровълнов'] }],
  ['toaster', { en: ['toaster'], bg: ['тостер'] }],
  ['steamer', { en: ['steamer'], bg: ['паровар', 'уред за готвене на пара'] }],
  [
    'grill',
    {
      en: ['grill', 'grilling', 'barbecue', 'bbq'],
      bg: ['грил', 'скара', 'скарата', 'барбекю'],
    },
  ],
  [
    'oven',
    {
      en: ['oven', 'bake for', 'bake at', 'bake until', 'roast for'],
      bg: ['фурна', 'фурната', 'печете в'],
    },
  ],
  [
    'stove',
    {
      en: ['stove', 'stovetop', 'skillet', 'frying pan', 'saucepan', 'hob'],
      bg: ['котлон', 'тиган'],
    },
  ],
];

const normalize = (text: string): string =>
  ` ${text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()} `;

/** The equipment the texts (steps, tool names) mention, in catalog order. */
export const detectEquipment = (texts: readonly string[]): EquipmentKey[] => {
  // Joined with a mark, so a phrase cannot run from one text into the next.
  let rest = texts.map(normalize).join('|');
  const found: EquipmentKey[] = [];

  for (const [key, words] of WORDS) {
    const patterns = [
      ...words.en.map(word => new RegExp(` ${word}s?(?= )`, 'g')),
      ...words.bg.map(stem => new RegExp(` ${stem}\\p{L}*(?= )`, 'gu')),
    ];
    for (const pattern of patterns) {
      const without = rest.replace(pattern, ' ');
      if (without === rest) continue;
      rest = without;
      if (key) found.push(key);
    }
  }
  return equipmentKeysOf(found);
};
