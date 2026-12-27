import { describe, expect, it } from 'vitest';
import { formValuesOf } from './storage-form-values';

describe('formValuesOf', () => {
  it('gives empty fields for a new item in the chosen place', () => {
    expect(formValuesOf(null, 'freezer')).toEqual({
      location: 'freezer',
      name: '',
      quantity: '',
      unit: '',
      expiresOn: '',
      ingredientId: '',
    });
  });

  it('shows a stored item as text in its fields', () => {
    expect(
      formValuesOf(
        {
          id: 'a',
          location: 'fridge',
          name: 'Milk',
          ingredientId: 'i',
          quantity: 1.5,
          unit: 'l',
          expiresOn: '2026-12-30',
        },
        'fridge'
      )
    ).toEqual({
      location: 'fridge',
      name: 'Milk',
      quantity: '1.5',
      unit: 'l',
      expiresOn: '2026-12-30',
      ingredientId: 'i',
    });
  });
});
