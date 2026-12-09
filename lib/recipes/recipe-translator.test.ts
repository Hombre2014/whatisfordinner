import { describe, expect, it } from 'vitest';
import {
  createRecipeTranslator,
  getServingsMessage,
} from './recipe-translator';

describe('createRecipeTranslator', () => {
  it('speaks the language of the recipe', () => {
    const en = createRecipeTranslator('en');
    const bg = createRecipeTranslator('bg');

    expect(en('list.minutes', { count: 30 })).toBe('30 min');
    expect(bg('list.minutes', { count: 30 })).toBe('30 мин');
    expect(en('detail.grams', { value: 12.5 })).toBe('12.5 g');
    expect(bg('detail.grams', { value: 12.5 })).toBe('12,5 г');
  });
});

describe('getServingsMessage', () => {
  it('gives the raw message of each language', () => {
    expect(getServingsMessage('en')).toContain('serving');
    expect(getServingsMessage('bg')).toContain('порции');
  });
});
