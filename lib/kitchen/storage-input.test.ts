import { describe, expect, it } from 'vitest';
import {
  MAX_STORAGE_NAME_LENGTH,
  isCalendarDate,
  readStorageForm,
  validateStorageForm,
  type StorageFormValues,
} from './storage-input';

const VALID: StorageFormValues = {
  location: 'fridge',
  name: 'Milk',
  quantity: '1,5',
  unit: 'l',
  expiresOn: '2026-12-30',
  ingredientId: '',
};

describe('validateStorageForm', () => {
  it('accepts a complete item and reads the quantity with a comma', () => {
    const result = validateStorageForm(VALID);

    expect(result).toEqual({
      ok: true,
      data: {
        location: 'fridge',
        name: 'Milk',
        quantity: 1.5,
        unit: 'l',
        expiresOn: '2026-12-30',
        ingredientId: null,
      },
    });
  });

  it('accepts an item with only a name and a location', () => {
    const result = validateStorageForm({
      ...VALID,
      quantity: '',
      unit: '',
      expiresOn: '',
    });

    expect(result).toMatchObject({
      ok: true,
      data: { quantity: null, unit: null, expiresOn: null },
    });
  });

  it('reports every wrong field at once', () => {
    const result = validateStorageForm({
      location: 'attic',
      name: '',
      quantity: '-2',
      unit: 'bushel',
      expiresOn: '2026-02-30',
      ingredientId: 'not-an-id',
    });

    expect(result).toEqual({
      ok: false,
      errors: {
        location: true,
        name: true,
        quantity: true,
        unit: true,
        expiresOn: true,
        ingredientId: true,
      },
    });
  });

  it('refuses a name that is too long', () => {
    const result = validateStorageForm({
      ...VALID,
      name: 'x'.repeat(MAX_STORAGE_NAME_LENGTH + 1),
    });

    expect(result).toEqual({ ok: false, errors: { name: true } });
  });

  it.each(['0', '1.2345', 'ten', '1000001'])(
    'refuses the quantity %s',
    quantity => {
      expect(validateStorageForm({ ...VALID, quantity })).toEqual({
        ok: false,
        errors: { quantity: true },
      });
    }
  );

  it('keeps a valid dictionary id from the picker', () => {
    const id = '0b9f5d7e-2d3a-4c36-9b1e-6f4a8c1d2e3f';

    expect(validateStorageForm({ ...VALID, ingredientId: id })).toMatchObject({
      ok: true,
      data: { ingredientId: id },
    });
  });
});

describe('readStorageForm', () => {
  it('reads each field as trimmed text, and empty when missing', () => {
    const data = new FormData();
    data.set('location', ' pantry ');
    data.set('name', '  Rice ');

    expect(readStorageForm(data)).toEqual({
      values: {
        location: 'pantry',
        name: 'Rice',
        quantity: '',
        unit: '',
        expiresOn: '',
        ingredientId: '',
      },
      errors: {},
    });
  });

  it.each(['quantity', 'unit', 'expiresOn', 'ingredientId'])(
    'reports a %s that is not text',
    field => {
      const data = new FormData();
      data.set(field, new File(['x'], 'x.txt'));

      expect(readStorageForm(data).errors).toEqual({ [field]: true });
    }
  );
});

describe('isCalendarDate', () => {
  it('accepts real dates, including a leap day', () => {
    expect(isCalendarDate('2028-02-29')).toBe(true);
  });

  it('refuses dates that do not exist or are malformed', () => {
    expect(isCalendarDate('2027-02-29')).toBe(false);
    expect(isCalendarDate('26.12.2026')).toBe(false);
  });
});
