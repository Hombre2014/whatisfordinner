import { describe, expect, it } from 'vitest';
import { readFormLocale } from './form-locale';

const withLocale = (value: string | File | null) => {
  const data = new FormData();
  if (value !== null) data.set('locale', value);
  return data;
};

describe('readFormLocale', () => {
  it.each(['en', 'bg'])('keeps the supported language %s', locale => {
    expect(readFormLocale(withLocale(locale))).toBe(locale);
  });

  it.each(['fr', '', 'EN', '../en', 'en/../../admin'])(
    'falls back to the default for %j',
    locale => {
      expect(readFormLocale(withLocale(locale))).toBe('en');
    }
  );

  it('falls back to the default when it is missing or not text', () => {
    expect(readFormLocale(withLocale(null))).toBe('en');
    expect(readFormLocale(withLocale(new File(['x'], 'locale.txt')))).toBe(
      'en'
    );
  });
});
