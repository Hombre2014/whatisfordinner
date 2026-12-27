import { describe, expect, it } from 'vitest';
import { groupIngredients } from './ingredient-picker';

describe('groupIngredients', () => {
  it('groups by category in the category order, sorted by label', () => {
    const groups = groupIngredients(
      [
        { id: 'b', key: 'tomato', category: 'produce' },
        { id: 'a', key: 'chicken', category: 'meat' },
        { id: 'c', key: 'apple', category: 'produce' },
      ],
      'en'
    );

    expect(groups).toEqual([
      {
        category: 'produce',
        items: [
          { id: 'c', label: 'Apple' },
          { id: 'b', label: 'Tomato' },
        ],
      },
      { category: 'meat', items: [{ id: 'a', label: 'Chicken' }] },
    ]);
  });

  it('labels in the user language', () => {
    const groups = groupIngredients(
      [{ id: 'a', key: 'onion', category: 'produce' }],
      'bg'
    );

    expect(groups[0].items).toEqual([{ id: 'a', label: 'Лук' }]);
  });

  it('leaves out an unknown key or an unknown category', () => {
    const groups = groupIngredients(
      [
        { id: 'a', key: 'no-such-key', category: 'produce' },
        { id: 'b', key: 'onion', category: 'no-such-category' },
      ],
      'en'
    );

    expect(groups).toEqual([]);
  });
});
