import { describe, expect, it } from 'vitest';
import { parsePage } from './recipe-page';

describe('parsePage', () => {
  it.each([
    ['1', 1],
    ['2', 2],
    ['9999', 9999],
  ])('reads %j as page %i', (value, page) => {
    expect(parsePage(value)).toBe(page);
  });

  it.each([
    undefined,
    '',
    '0',
    '-3',
    '1.5',
    '2abc',
    '0007',
    '10000',
    ' 2',
    ['2', '3'],
  ])('falls back to the first page for %j', value => {
    expect(parsePage(value)).toBe(1);
  });
});
