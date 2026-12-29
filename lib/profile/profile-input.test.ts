import { describe, expect, it } from 'vitest';
import {
  findNonTextFields,
  readProfileForm,
  validateProfile,
} from './profile-input';
import { emptyProfileValues } from './profile-values';

const ID = '0b9f5d7e-2d3a-4c36-9b1e-6f4a8c1d2e3f';
const values = (changes: object = {}) => ({
  ...emptyProfileValues('en'),
  ...changes,
});

describe('readProfileForm', () => {
  it('reads text and lists, without repeats or blanks', () => {
    const data = new FormData();
    data.set('locale', 'bg');
    data.append('allergies', 'eggs');
    data.append('allergies', 'eggs');
    data.append('allergies', '');
    data.set('householdSize', ' 4 ');
    data.set('likedCuisines', 'Italian');

    expect(readProfileForm(data)).toMatchObject({
      allergies: ['eggs'],
      householdSize: '4',
      likedCuisines: 'Italian',
      diets: [],
      language: 'bg',
    });
  });

  it('refuses an unsupported language instead of replacing it', () => {
    const data = new FormData();
    data.set('locale', 'bg');
    data.set('language', 'fr');

    expect(validateProfile(readProfileForm(data))).toEqual({
      ok: false,
      errors: { language: 'invalid' },
    });
  });

  it('keeps the chosen language', () => {
    const data = new FormData();
    data.set('language', 'bg');

    expect(readProfileForm(data).language).toBe('bg');
  });
});

describe('findNonTextFields', () => {
  it('refuses a file instead of reading it as empty', () => {
    const data = new FormData();
    data.set('householdSize', new File(['4'], 'size.txt'));
    data.append('allergies', 'eggs');
    data.append('allergies', new File(['fish'], 'fish.txt'));

    expect(findNonTextFields(data)).toEqual({
      allergies: 'invalid',
      householdSize: 'invalid',
    });
  });

  it('accepts text, blank values and absent fields', () => {
    const data = new FormData();
    data.set('householdSize', '');

    expect(findNonTextFields(data)).toEqual({});
  });
});

describe('ingredient ids in different cases', () => {
  it('count as one ingredient', () => {
    const data = new FormData();
    data.append('likedIngredientIds', ID);
    data.append('likedIngredientIds', ID.toUpperCase());
    data.append('excludedIngredientIds', ID.toUpperCase());
    const read = readProfileForm(data);

    expect(read.likedIngredientIds).toEqual([ID]);
    expect(validateProfile(read)).toEqual({
      ok: false,
      errors: { likedIngredientIds: 'conflict' },
    });
  });
});

describe('validateProfile', () => {
  it('accepts an empty profile: every field is optional', () => {
    expect(validateProfile(values())).toMatchObject({
      ok: true,
      data: { spiceLevel: null, householdSize: null, likedCuisines: [] },
    });
  });

  it('converts numbers and splits cuisines', () => {
    const result = validateProfile(
      values({
        maxTotalMinutes: '45',
        fatGoalG: '0',
        likedCuisines: 'Italian, , Bulgarian,Italian',
        diets: ['PescatarianDiet'],
      })
    );

    expect(result).toMatchObject({
      ok: true,
      data: {
        maxTotalMinutes: 45,
        fatGoalG: 0,
        likedCuisines: ['Italian', 'Bulgarian'],
      },
    });
  });

  it.each([
    ['diets', ['Carnivore']],
    ['allergies', ['dust']],
    ['spiceLevel', 'volcanic'],
    ['householdSize', '0'],
    ['householdSize', '2.5'],
    ['calorieGoal', '-1'],
    ['likedIngredientIds', ['not-an-id']],
    ['likedCuisines', 'x'.repeat(101)],
  ])('refuses %s = %o', (field, value) => {
    expect(validateProfile(values({ [field]: value }))).toEqual({
      ok: false,
      errors: { [field]: 'invalid' },
    });
  });

  it.each([
    [{ likedIngredientIds: [ID], dislikedIngredientIds: [ID] }],
    [{ likedIngredientIds: [ID], excludedIngredientIds: [ID] }],
  ])('refuses an ingredient both liked and not: %o', changes => {
    expect(validateProfile(values(changes))).toEqual({
      ok: false,
      errors: { likedIngredientIds: 'conflict' },
    });
  });

  it('refuses a method both preferred and avoided', () => {
    const result = validateProfile(
      values({ preferredMethods: ['fried'], avoidedMethods: ['fried'] })
    );

    expect(result).toEqual({
      ok: false,
      errors: { preferredMethods: 'conflict' },
    });
  });

  it('refuses preparation longer than the total time', () => {
    const result = validateProfile(
      values({ maxPrepMinutes: '60', maxTotalMinutes: '30' })
    );

    expect(result).toEqual({
      ok: false,
      errors: { maxPrepMinutes: 'prepOverTotal' },
    });
  });
});
