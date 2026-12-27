import { describe, expect, it } from 'vitest';
import { detectEquipment } from './detect';

describe('detectEquipment', () => {
  it.each([
    ['Preheat the oven to 180C.', ['oven']],
    ['Bake for 20 minutes.', ['oven']],
    ['Heat oil in a skillet.', ['stove']],
    ['Cook in the air fryer for 10 minutes.', ['air-fryer']],
    [
      'Blitz in a food processor, then use a mixer.',
      ['mixer', 'food-processor'],
    ],
    ['Fire up both grills.', ['grill']],
    ['Загрейте фурната на 200 градуса.', ['oven']],
    ['Запържете в тиган.', ['stove']],
    ['Пасирайте с пасатор.', ['blender']],
    ['Гответе във въздушен фритюрник.', ['air-fryer']],
    ['Сложете на скарата.', ['grill']],
    ['Гответе във въздушния фритюрник.', ['air-fryer']],
    ['Въздушният фритюрник загрява бързо.', ['air-fryer']],
    ['Пържете във фритюрника.', ['deep-fryer']],
  ])('reads "%s"', (step, expected) => {
    expect(detectEquipment([step])).toEqual(expected);
  });

  it.each([
    'Brown the meat in a Dutch oven.',
    'Add the baking powder.',
    'Mix well and serve.',
    'Добавете фурмите.',
  ])('finds nothing in "%s"', step => {
    expect(detectEquipment([step])).toEqual([]);
  });

  it('does not join two texts into one phrase', () => {
    expect(detectEquipment(['Hot air', 'fryer oil'])).toEqual([]);
  });
});
