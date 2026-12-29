import { describe, expect, it } from 'vitest';
import { normalizeBarcode } from './barcode';

describe('normalizeBarcode', () => {
  it.each([
    ['3017624010701', '3017624010701'],
    ['3 017624 010701', '3017624010701'],
    ['96385074', '96385074'],
    ['036000291452', '0036000291452'],
  ])('accepts %s', (typed, stored) => {
    expect(normalizeBarcode(typed)).toBe(stored);
  });

  it.each([
    '3017624010702',
    '12345',
    '301762401070a',
    '../etc/passwd',
    '',
    null,
    42,
  ])('refuses %s', value => {
    expect(normalizeBarcode(value)).toBeNull();
  });
});
