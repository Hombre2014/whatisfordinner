import { describe, expect, it } from 'vitest';
import { MAX_SERVINGS } from './recipe-input';
import {
  MAX_SCALED_SERVINGS,
  MIN_SERVINGS,
  hasLeadingAmount,
  parseServings,
  scaleIngredientLine,
} from './scale-ingredient';

const scale = (line: string, factor: number, locale = 'en') =>
  scaleIngredientLine(line, factor, locale);

describe('parseServings', () => {
  it.each([
    ['4', 4],
    ['4 servings', 4],
    ['Serves 4-6', 4],
    ['12', 12],
    [String(MAX_SERVINGS), MAX_SERVINGS],
  ])('reads %j as %i', (text, servings) => {
    expect(parseServings(text)).toBe(servings);
  });

  it.each([null, '', 'a few', '0', '000', String(MAX_SERVINGS + 1)])(
    'gives nothing for %j',
    text => {
      expect(parseServings(text)).toBeNull();
    }
  );

  it('uses the same limits as the form', () => {
    expect(MIN_SERVINGS).toBe(1);
    expect(MAX_SCALED_SERVINGS).toBe(MAX_SERVINGS);
  });
});

describe('scaleIngredientLine', () => {
  it.each([
    ['2 cups flour', 2, '4 cups flour'],
    ['2 cups flour', 1.5, '3 cups flour'],
    ['500 g tomatoes', 1.5, '750 g tomatoes'],
    ['500g tomatoes', 2, '1000g tomatoes'],
    ['1 onion', 3, '3 onion'],
    ['4 tomatoes', 0.5, '2 tomatoes'],
    ['3 eggs', 0.5, '1 ½ eggs'],
  ])('scales %j by %d to %j', (line, factor, expected) => {
    expect(scale(line, factor)).toBe(expected);
  });

  it('leaves the line alone when nothing changes', () => {
    expect(scale('1/2 tsp salt', 1)).toBe('1/2 tsp salt');
    expect(scale('½ tsp salt', 1)).toBe('½ tsp salt');
  });

  describe('fractions', () => {
    it.each([
      ['1/2 tsp salt', 3, '1 ½ tsp salt'],
      ['1/2 tsp salt', 0.5, '¼ tsp salt'],
      ['1/2 tsp salt', 2, '1 tsp salt'],
      ['1 1/2 cups milk', 2, '3 cups milk'],
      ['1 1/2 cups milk', 1.5, '2 ¼ cups milk'],
      ['1½ cups milk', 2, '3 cups milk'],
      ['½ cup sugar', 2, '1 cup sugar'],
      ['⅓ cup oil', 2, '⅔ cup oil'],
      ['3/4 cup rice', 1 / 3, '¼ cup rice'],
      ['1 tbsp honey', 1 / 3, '⅓ tbsp honey'],
      ['1 tbsp honey', 1 / 8, '⅛ tbsp honey'],
    ])('scales %j by %d to %j', (line, factor, expected) => {
      expect(scale(line, factor)).toBe(expected);
    });

    it('writes an amount that is not near a fraction as a decimal', () => {
      expect(scale('1 cup rice', 1.2)).toBe('1.2 cup rice');
      expect(scale('1 cup rice', 0.06)).toBe('0.06 cup rice');
    });

    it('picks the nearest fraction', () => {
      expect(scale('1 cup rice', 0.35)).toBe('⅓ cup rice');
      expect(scale('1 cup rice', 0.36)).toBe('⅜ cup rice');
    });

    it('rounds an amount that is almost a whole number', () => {
      expect(scale('1 cup rice', 2.98)).toBe('3 cup rice');
      expect(scale('1 cup rice', 3.02)).toBe('3 cup rice');
    });

    it('keeps a fraction with a zero denominator as it is', () => {
      expect(scale('1/0 something', 2)).toBe('1/0 something');
    });
  });

  describe('decimals', () => {
    it.each([
      ['1.5 kg potatoes', 2, '3 kg potatoes'],
      ['0.25 l milk', 2, '0.5 l milk'],
      ['2.5 kg potatoes', 1.5, '3.75 kg potatoes'],
    ])('reads the dot in %j and keeps a decimal', (line, factor, expected) => {
      expect(scale(line, factor)).toBe(expected);
    });

    it('reads a decimal comma and writes the mark of the page language', () => {
      expect(scale('1,5 кг картофи', 3, 'bg')).toBe('4,5 кг картофи');
      expect(scale('1,5 кг картофи', 3, 'en')).toBe('4.5 кг картофи');
      expect(scale('2,5 кг картофи', 1.5, 'bg')).toBe('3,75 кг картофи');
    });

    it('reads a comma followed by three digits as thousands', () => {
      expect(scale('1,500 g flour', 2)).toBe('3000 g flour');
    });

    it('rounds large amounts', () => {
      expect(scale('125 g butter', 1.5)).toBe('188 g butter');
      expect(scale('15 g yeast', 1.5)).toBe('22.5 g yeast');
      expect(scale('15 g yeast', 1.3)).toBe('19.5 g yeast');
    });
  });

  describe('ranges', () => {
    it.each([
      ['2-3 cloves garlic', 2, '4-6 cloves garlic'],
      ['2 - 3 cloves garlic', 2, '4 - 6 cloves garlic'],
      ['2–3 cloves garlic', 2, '4–6 cloves garlic'],
      ['2 to 3 cloves garlic', 2, '4 to 6 cloves garlic'],
      ['2 до 3 скилидки чесън', 2, '4 до 6 скилидки чесън'],
      ['1/2-1 tsp salt', 2, '1-2 tsp salt'],
    ])('scales both ends of %j', (line, factor, expected) => {
      expect(scale(line, factor)).toBe(expected);
    });
  });

  describe('lines that are not scaled', () => {
    it.each([
      'Salt to taste',
      'a pinch of pepper',
      'Juice of 2 lemons',
      'щипка сол',
      'Пилешки гърди 500 г',
      '',
      '   ',
    ])('leaves %j as it is', line => {
      expect(scale(line, 2)).toBe(line);
    });

    it('leaves a percentage as it is', () => {
      expect(scale('100% orange juice', 2)).toBe('100% orange juice');
    });

    it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
      'leaves the line alone for the factor %d',
      factor => {
        expect(scale('2 cups flour', factor)).toBe('2 cups flour');
      }
    );
  });

  it('scales only the leading amount and keeps the rest', () => {
    expect(scale('1 can (14 oz) tomatoes, drained', 2)).toBe(
      '2 can (14 oz) tomatoes, drained'
    );
    expect(scale('  2 cups flour, sifted', 2)).toBe('  4 cups flour, sifted');
  });
});

describe('hasLeadingAmount', () => {
  it.each(['2 cups flour', '½ cup', '1/2 tsp', '2-3 cloves', '1,5 кг'])(
    'is true for %j',
    line => {
      expect(hasLeadingAmount(line)).toBe(true);
    }
  );

  it.each(['salt to taste', 'щипка сол', '', '1/0 something'])(
    'is false for %j',
    line => {
      expect(hasLeadingAmount(line)).toBe(false);
    }
  );
});
