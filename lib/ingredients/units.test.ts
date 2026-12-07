import { describe, expect, it } from 'vitest';
import {
  UNITS,
  UNIT_KEYS,
  findUnit,
  getUnit,
  normalizeUnitText,
} from './units';

describe('the unit list', () => {
  it('defines every key exactly once', () => {
    expect(UNITS.map(unit => unit.key).sort()).toEqual([...UNIT_KEYS].sort());
  });

  it('gives every unit at least one spelling', () => {
    for (const unit of UNITS) {
      expect(unit.en.length + unit.bg.length, unit.key).toBeGreaterThan(0);
    }
  });

  it('never gives one spelling to two different units', () => {
    const owner = new Map<string, string>();
    for (const unit of UNITS) {
      for (const spelling of [...unit.en, ...unit.bg]) {
        const normalized = normalizeUnitText(spelling);
        expect(normalized, `${unit.key}: "${spelling}"`).not.toBe('');
        const previous = owner.get(normalized);
        expect(
          previous === undefined || previous === unit.key,
          `"${normalized}" is both ${previous} and ${unit.key}`
        ).toBe(true);
        owner.set(normalized, unit.key);
      }
    }
  });

  it('has no spelling that is only upper case or has stray spaces', () => {
    for (const unit of UNITS) {
      for (const spelling of [...unit.en, ...unit.bg]) {
        expect(spelling).toBe(spelling.toLowerCase());
        expect(spelling).toBe(spelling.trim());
      }
    }
  });

  it('leaves out the ambiguous spellings on purpose', () => {
    for (const word of ['t', 'c', 'in', 'сл']) {
      expect(findUnit([word]), word).toBeNull();
    }
  });
});

describe('normalizeUnitText', () => {
  it.each([
    ['Tbsp.', 'tbsp'],
    ['ст.л.', 'ст л'],
    ['ст. л.', 'ст л'],
    ['  Fl.   Oz. ', 'fl oz'],
    ['ЧАША', 'чаша'],
  ])('turns %j into %j', (input, expected) => {
    expect(normalizeUnitText(input)).toBe(expected);
  });
});

describe('findUnit', () => {
  it.each([
    [['tbsp'], 'tbsp', 1],
    [['Tbsp.'], 'tbsp', 1],
    [['TABLESPOONS'], 'tbsp', 1],
    [['tsp'], 'tsp', 1],
    [['teaspoon', 'salt'], 'tsp', 1],
    [['cups'], 'cup', 1],
    [['g'], 'g', 1],
    [['grams', 'of', 'flour'], 'g', 1],
    [['kg'], 'kg', 1],
    [['ml'], 'ml', 1],
    [['l'], 'l', 1],
    [['oz'], 'oz', 1],
    [['lbs'], 'lb', 1],
    [['pinch'], 'pinch', 1],
    [['cloves', 'garlic'], 'clove', 1],
    [['can', 'tomatoes'], 'can', 1],
    [['fl', 'oz', 'milk'], 'fl_oz', 2],
    [['fl.', 'oz.'], 'fl_oz', 2],
    [['dessert', 'spoons'], 'dsp', 2],
    [['г'], 'g', 1],
    [['гр.'], 'g', 1],
    [['мл'], 'ml', 1],
    [['кг'], 'kg', 1],
    [['л'], 'l', 1],
    [['ч.л.'], 'tsp', 1],
    [['ч.', 'л.'], 'tsp', 2],
    [['ст.л.'], 'tbsp', 1],
    [['ст.', 'л.', 'зехтин'], 'tbsp', 2],
    [['с.л.'], 'tbsp', 1],
    [['супена', 'лъжица', 'олио'], 'tbsp', 2],
    [['чаена', 'лъжица'], 'tsp', 2],
    [['лъжица', 'захар'], 'tbsp', 1],
    [['лъжичка', 'сол'], 'tsp', 1],
    [['чаши', 'брашно'], 'cup', 1],
    [['щипка', 'сол'], 'pinch', 1],
    [['скилидки', 'чесън'], 'clove', 1],
    [['бр.', 'яйца'], 'piece', 1],
    [['консерва', 'домати'], 'can', 1],
  ] as const)('reads %j as %s (%i words)', (words, key, count) => {
    expect(findUnit(words)).toMatchObject({
      unit: { key },
      words: count,
    });
  });

  it('prefers the longest spelling', () => {
    // `лъжица` alone is a tablespoon, `чаена лъжица` is a teaspoon.
    expect(findUnit(['чаена', 'лъжица'])?.unit.key).toBe('tsp');
    expect(findUnit(['лъжица'])?.unit.key).toBe('tbsp');
  });

  it.each([[[]], [['flour']], [['eggs']], [['']], [['домати']], [['1']]])(
    'finds no unit in %j',
    words => {
      expect(findUnit(words)).toBeNull();
    }
  );

  it('only looks at the start of the words', () => {
    expect(findUnit(['large', 'cup'])).toBeNull();
  });
});

describe('getUnit', () => {
  it('returns the definition for a key', () => {
    expect(getUnit('pinch')).toMatchObject({ key: 'pinch', standalone: true });
    expect(getUnit('g').standalone).toBeUndefined();
  });
});
