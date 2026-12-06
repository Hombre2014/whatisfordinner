import { describe, expect, it } from 'vitest';
import {
  MAX_PASTED_HTML_BYTES,
  checkImportForm,
  readImportForm,
} from './import-form';

describe('readImportForm', () => {
  it('reads the fields and trims the link', () => {
    const data = new FormData();
    data.set('url', '  https://example.com/soup  ');
    data.set('html', '<p>x</p>');

    expect(readImportForm(data)).toEqual({
      url: 'https://example.com/soup',
      html: '<p>x</p>',
    });
  });

  it('gives empty text for missing fields and for files', () => {
    const data = new FormData();
    data.set('html', new File(['x'], 'x.html'));

    expect(readImportForm(data)).toEqual({ url: '', html: '' });
  });
});

describe('checkImportForm', () => {
  it('asks to fetch a link', () => {
    expect(checkImportForm({ url: 'https://example.com/a', html: '' })).toEqual(
      {
        ok: true,
        mode: 'link',
        url: 'https://example.com/a',
      }
    );
  });

  it('treats blank pasted HTML as none', () => {
    expect(
      checkImportForm({ url: 'https://example.com/a', html: '  \n ' })
    ).toMatchObject({ ok: true, mode: 'link' });
  });

  it('needs a link when nothing is pasted', () => {
    expect(checkImportForm({ url: '', html: '' })).toEqual({
      ok: false,
      error: 'urlRequired',
    });
  });

  it('reads pasted HTML, with or without a link', () => {
    expect(checkImportForm({ url: '', html: '<p>x</p>' })).toEqual({
      ok: true,
      mode: 'html',
      html: '<p>x</p>',
      url: '',
    });
    expect(
      checkImportForm({ url: 'https://example.com/a', html: '<p>x</p>' })
    ).toMatchObject({ mode: 'html', url: 'https://example.com/a' });
  });

  it.each([
    'not a link',
    'ftp://example.com/a',
    'javascript:alert(1)',
    'https://user:secret@example.com/a',
    'https://user@example.com/a',
    `https://example.com/${'a'.repeat(2000)}`,
  ])('refuses the link %j in either mode', url => {
    expect(checkImportForm({ url, html: '' })).toEqual({
      ok: false,
      error: 'invalidUrl',
    });
    expect(checkImportForm({ url, html: '<p>x</p>' })).toEqual({
      ok: false,
      error: 'invalidUrl',
    });
  });

  it('refuses pasted HTML that is too long, and accepts the longest allowed', () => {
    expect(
      checkImportForm({ url: '', html: 'x'.repeat(MAX_PASTED_HTML_BYTES + 1) })
    ).toEqual({ ok: false, error: 'tooLarge' });
    expect(
      checkImportForm({ url: '', html: 'x'.repeat(MAX_PASTED_HTML_BYTES) })
    ).toMatchObject({ ok: true, mode: 'html' });
  });

  it('counts bytes, not characters: Cyrillic takes two bytes a character', () => {
    const fits = 'я'.repeat(MAX_PASTED_HTML_BYTES / 2);
    expect(fits.length).toBe(MAX_PASTED_HTML_BYTES / 2);
    expect(checkImportForm({ url: '', html: fits })).toMatchObject({
      ok: true,
      mode: 'html',
    });
    expect(checkImportForm({ url: '', html: fits + 'я' })).toEqual({
      ok: false,
      error: 'tooLarge',
    });
    // Three bytes a character.
    expect(
      checkImportForm({
        url: '',
        html: '你'.repeat(Math.floor(MAX_PASTED_HTML_BYTES / 3) + 1),
      })
    ).toEqual({ ok: false, error: 'tooLarge' });
  });

  it('keeps the largest paste well under the 3 MB limit on the form body', () => {
    expect(MAX_PASTED_HTML_BYTES).toBeLessThan(3 * 1024 * 1024);
  });

  it('reports a bad link before a too-large paste', () => {
    expect(
      checkImportForm({
        url: 'ftp://x',
        html: 'x'.repeat(MAX_PASTED_HTML_BYTES + 1),
      })
    ).toEqual({ ok: false, error: 'invalidUrl' });
  });
});
