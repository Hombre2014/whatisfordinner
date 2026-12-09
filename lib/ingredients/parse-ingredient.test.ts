import { describe, expect, it } from 'vitest';
import { parseIngredientLine } from './parse-ingredient';

const parse = (line: string) => parseIngredientLine(line);

describe('parseIngredientLine: amounts and units', () => {
  it.each([
    ['2 eggs', 2, null, null, 'eggs'],
    ['1 1/2 cups flour', 1.5, null, 'cup', 'flour'],
    ['1/2 tsp salt', 0.5, null, 'tsp', 'salt'],
    ['1.5 kg potatoes', 1.5, null, 'kg', 'potatoes'],
    ['1,5 kg картофи', 1.5, null, 'kg', 'картофи'],
    ['500g flour', 500, null, 'g', 'flour'],
    ['500 г брашно', 500, null, 'g', 'брашно'],
    ['2-3 tbsp olive oil', 2, 3, 'tbsp', 'olive oil'],
    ['2–3 ст.л. зехтин', 2, 3, 'tbsp', 'зехтин'],
    ['2 to 3 cloves garlic', 2, 3, 'clove', 'garlic'],
    ['1 или 2 чаши мляко', 1, 2, 'cup', 'мляко'],
    ['½ cup sugar', 0.5, null, 'cup', 'sugar'],
    ['1½ cups milk', 1.5, null, 'cup', 'milk'],
    ['2 ч.л. сол', 2, null, 'tsp', 'сол'],
    ['3 fl oz cream', 3, null, 'fl_oz', 'cream'],
    ['10-inch tortillas', 10, null, 'inch', 'tortillas'],
    ['2 cups of water', 2, null, 'cup', 'water'],
    ['2 чаши от брашното', 2, null, 'cup', 'брашното'],
  ])('reads %j', (line, quantity, quantityMax, unit, name) => {
    expect(parse(line)).toMatchObject({ quantity, quantityMax, unit, name });
  });

  it.each([
    ['a pinch of salt', 1, 'pinch', 'salt'],
    ['pinch of salt', null, 'pinch', 'salt'],
    ['щипка сол', null, 'pinch', 'сол'],
    ['една щипка сол', 1, 'pinch', 'сол'],
    ['half a cup of milk', 0.5, 'cup', 'milk'],
    ['half cup milk', 0.5, 'cup', 'milk'],
    ['about 2 cups flour', 2, 'cup', 'flour'],
    ['около 200 г масло', 200, 'g', 'масло'],
  ])('reads the words in %j', (line, quantity, unit, name) => {
    expect(parse(line)).toMatchObject({ quantity, unit, name });
  });

  it('does not take a measure without a number as a unit', () => {
    expect(parse('g flour')).toMatchObject({ unit: null, name: 'g flour' });
  });

  it('keeps the unit in the name when nothing else is left', () => {
    expect(parse('2 cups')).toMatchObject({
      quantity: 2,
      unit: null,
      name: 'cups',
    });
  });

  it('does not take "a" or "half" as an amount without a unit', () => {
    expect(parse('a la carte sauce')).toMatchObject({
      quantity: null,
      name: 'a la carte sauce',
    });
    expect(parse('half-and-half')).toMatchObject({
      quantity: null,
      name: 'half-and-half',
    });
  });

  it('leaves the upper end empty when it is not above the lower one', () => {
    expect(parse('3-2 eggs')).toMatchObject({ quantity: 3, quantityMax: null });
  });

  it('refuses amounts that are zero or absurd', () => {
    expect(parse('0 eggs')).toMatchObject({ quantity: null });
    expect(parse('99999999 eggs')).toMatchObject({ quantity: null });
  });

  it('refuses an amount that rounds to zero and keeps the text', () => {
    expect(parse('1/10000 tsp salt')).toMatchObject({
      quantity: null,
      unit: null,
      name: '1/10000 tsp salt',
    });
    expect(parse('1/8 tsp salt')).toMatchObject({
      quantity: 0.125,
      unit: 'tsp',
    });
  });

  it.each([
    ['1,2,3 cups flour'],
    ['1.2.3 cups flour'],
    ['1,2,3-4 cups flour'],
    ['2-1,2,3 cups flour'],
  ])('keeps a malformed number in the name: %j', line => {
    const result = parse(line);
    expect(result.quantity).toBeNull();
    expect(result.unit).toBeNull();
    expect(result.name).toBe(line);
  });

  it('still reads ordinary decimals', () => {
    expect(parse('1,5 cups flour')).toMatchObject({
      quantity: 1.5,
      unit: 'cup',
    });
    expect(parse('1.5 cups flour.')).toMatchObject({ quantity: 1.5 });
    expect(parse('500g flour')).toMatchObject({ quantity: 500, unit: 'g' });
  });

  it.each([
    ['2% milk'],
    ['2 % milk'],
    ['1-2% milk'],
    ['1,5% milk'],
    ['100% whole wheat flour'],
  ])('does not read a percentage as an amount: %j', line => {
    expect(parse(line)).toMatchObject({
      quantity: null,
      quantityMax: null,
      unit: null,
      name: line,
    });
  });

  it('still reads an amount in front of a percentage food', () => {
    expect(parse('2 cups 2% milk')).toMatchObject({
      quantity: 2,
      unit: 'cup',
      name: '2% milk',
    });
  });
});

describe('parseIngredientLine: notes and flags', () => {
  it.each([
    ['1 cup flour, sifted', 'flour', 'sifted'],
    ['1 cup flour (sifted)', 'flour', 'sifted'],
    ['2 cups milk (about 500 ml), warm', 'milk', 'about 500 ml; warm'],
    ['1 tsp salt to taste', 'salt', 'to taste'],
    ['сол по вкус', 'сол', 'по вкус'],
    ['1 кг картофи, нарязани', 'картофи', 'нарязани'],
  ])('splits %j', (line, name, note) => {
    expect(parse(line)).toMatchObject({ name, note });
  });

  it('does not take the comma of a decimal for a note', () => {
    expect(parse('1,5 kg potatoes')).toMatchObject({
      quantity: 1.5,
      note: null,
    });
  });

  it.each([
    '1 cup nuts, optional',
    '1 cup nuts (optional)',
    'optional: 1 cup nuts',
    '1 чаша орехи по желание',
  ])('sees %j as optional', line => {
    const result = parse(line);
    expect(result.optional).toBe(true);
    expect(result.name).toMatch(/^(nuts|орехи)$/);
  });

  it('is not optional by default', () => {
    expect(parse('1 cup nuts').optional).toBe(false);
  });

  it('does not see "optional" inside another word', () => {
    expect(parse('optionalx').optional).toBe(false);
  });
});

describe('parseIngredientLine: never gives up the line', () => {
  it.each([
    [''],
    ['   '],
    ['()'],
    ['1'],
    ['2 cups,'],
    [','],
    ['- '],
    ['\u0000\u0001'],
    ['1/0 cup flour'],
    ['😀 salt'],
    ['х'.repeat(5000)],
    ['(((('],
  ])('does not throw for %j', line => {
    expect(() => parse(line)).not.toThrow();
    const result = parse(line);
    expect(typeof result.name).toBe('string');
  });

  it('keeps the text as the name when nothing can be read', () => {
    expect(parse('1')).toMatchObject({ quantity: null, name: '1' });
    expect(parse('Salt')).toMatchObject({ quantity: null, name: 'Salt' });
  });

  it('strips list markers', () => {
    expect(parse('• 2 eggs')).toMatchObject({ quantity: 2, name: 'eggs' });
    expect(parse('- 2 eggs')).toMatchObject({ quantity: 2, name: 'eggs' });
  });

  it('is fast on hostile lines', () => {
    const started = Date.now();
    parse('1 '.repeat(50_000));
    parse('(('.repeat(50_000));
    parse(','.repeat(50_000));
    parse('1/'.repeat(50_000));
    expect(Date.now() - started).toBeLessThan(1500);
  });
});

describe('parseIngredientLine: review regressions', () => {
  it('rejects a malformed mixed fraction as a whole', () => {
    expect(parse('1 1/2/3 cups flour')).toMatchObject({
      quantity: null,
      unit: null,
      name: '1 1/2/3 cups flour',
    });
    expect(parse('1 1/2 cups flour')).toMatchObject({
      quantity: 1.5,
      unit: 'cup',
    });
  });

  // A vulgar fraction is written out ("1 1/2") before the line is read.
  it.each([
    ['1½% milk', '1 1/2% milk'],
    ['.5% milk', '.5% milk'],
    ['1 1/2% milk', '1 1/2% milk'],
  ])('keeps a percentage in the name: %j', (line, name) => {
    expect(parse(line)).toMatchObject({ quantity: null, unit: null, name });
  });

  it('keeps a leading decimal point of an amount, but strips other leading dots', () => {
    expect(parse('.5 cup milk')).toMatchObject({ quantity: 0.5, unit: 'cup' });
    expect(parse('... salt')).toMatchObject({ name: 'salt' });
  });
});
