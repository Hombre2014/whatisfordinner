import { describe, expect, it } from 'vitest';
import { normalizeSourceUrl } from './normalize-source-url';

describe('normalizeSourceUrl', () => {
  it.each([
    ['https://example.com/recipe', 'https://example.com/recipe'],
    ['http://example.com/recipe', 'https://example.com/recipe'],
    ['  https://example.com/recipe  ', 'https://example.com/recipe'],
    ['https://EXAMPLE.com/Recipe', 'https://example.com/Recipe'],
    ['https://example.com/recipe/', 'https://example.com/recipe'],
    ['https://example.com/recipe///', 'https://example.com/recipe'],
    ['https://example.com/', 'https://example.com'],
    ['https://example.com', 'https://example.com'],
    ['https://example.com:443/recipe', 'https://example.com/recipe'],
    ['https://example.com/recipe#comments', 'https://example.com/recipe'],
    [
      'https://example.com/recipe?utm_source=x&utm_medium=y',
      'https://example.com/recipe',
    ],
    [
      'https://example.com/recipe?id=7&fbclid=abc&gclid=1',
      'https://example.com/recipe?id=7',
    ],
    ['https://example.com/r?UTM_Campaign=a', 'https://example.com/r'],
    ['https://example.com/r?b=2&a=1', 'https://example.com/r?a=1&b=2'],
  ])('turns %s into %s', (input, expected) => {
    expect(normalizeSourceUrl(input)).toBe(expected);
  });

  it('gives the same result for different ways of writing one page', () => {
    const forms = [
      'http://Example.com/soup/?utm_source=mail#top',
      'https://example.com/soup',
      'https://example.com:443/soup/',
    ];
    expect(new Set(forms.map(normalizeSourceUrl)).size).toBe(1);
  });

  it('keeps pages that differ apart', () => {
    expect(normalizeSourceUrl('https://example.com/a')).not.toBe(
      normalizeSourceUrl('https://example.com/b')
    );
    expect(normalizeSourceUrl('https://a.example.com/x')).not.toBe(
      normalizeSourceUrl('https://b.example.com/x')
    );
    expect(normalizeSourceUrl('https://example.com/r?id=1')).not.toBe(
      normalizeSourceUrl('https://example.com/r?id=2')
    );
  });

  it.each([
    '',
    '   ',
    'not a url',
    'ftp://example.com/x',
    'javascript:alert(1)',
  ])('gives null for %j', input => {
    expect(normalizeSourceUrl(input)).toBeNull();
  });
});
