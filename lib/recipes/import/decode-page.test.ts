import { describe, expect, it } from 'vitest';
import { decodePage } from './decode-page';

const bytes = (...values: number[]) => new Uint8Array(values);
// "Супа" in windows-1251.
const SOUP_1251 = bytes(0xd1, 0xf3, 0xef, 0xe0);

describe('decodePage', () => {
  it('reads UTF-8 by default', () => {
    const data = new TextEncoder().encode('<p>Супа café</p>');
    expect(decodePage(data, 'text/html')).toBe('<p>Супа café</p>');
  });

  it('drops a byte order mark', () => {
    const data = new Uint8Array([
      0xef,
      0xbb,
      0xbf,
      ...new TextEncoder().encode('Hi'),
    ]);
    expect(decodePage(data, 'text/html')).toBe('Hi');
  });

  it('uses the charset of the header', () => {
    expect(decodePage(SOUP_1251, 'text/html; charset=windows-1251')).toBe(
      'Супа'
    );
    expect(decodePage(SOUP_1251, 'text/html; charset="Windows-1251"')).toBe(
      'Супа'
    );
  });

  it('uses <meta charset> when the header names none', () => {
    const head = new TextEncoder().encode('<meta charset="windows-1251">');
    const data = new Uint8Array([...head, ...SOUP_1251]);
    expect(decodePage(data, 'text/html')).toBe(
      '<meta charset="windows-1251">Супа'
    );
  });

  it('uses the http-equiv form of the meta tag', () => {
    const head = new TextEncoder().encode(
      '<meta http-equiv="Content-Type" content="text/html; charset=windows-1251">'
    );
    const data = new Uint8Array([...head, ...SOUP_1251]);
    expect(decodePage(data, 'text/html')).toMatch(/Супа$/);
  });

  it('reads the real charset attribute, not text inside another attribute', () => {
    const utf8 = new TextEncoder().encode(
      `<meta name="note" data-x='charset=windows-1251'><p>Супа</p>`
    );
    expect(decodePage(utf8, 'text/html')).toBe(
      `<meta name="note" data-x='charset=windows-1251'><p>Супа</p>`
    );
  });

  it('ignores a content attribute that is not a Content-Type declaration', () => {
    const utf8 = new TextEncoder().encode(
      '<meta name="x" content="charset=windows-1251"><p>Супа</p>'
    );
    expect(decodePage(utf8, 'text/html')).toBe(
      '<meta name="x" content="charset=windows-1251"><p>Супа</p>'
    );
  });

  it('skips a commented-out meta tag', () => {
    const head = new TextEncoder().encode(
      '<!-- <meta charset="windows-1251"> --><meta charset="utf-8">'
    );
    const data = new Uint8Array([...head, ...new TextEncoder().encode('Супа')]);
    expect(decodePage(data, 'text/html')).toMatch(/Супа$/);
  });

  it('takes the first usable meta tag after others that declare nothing', () => {
    const head = new TextEncoder().encode(
      '<meta name="a" content="b"><meta http-equiv="refresh" content="5"><meta charset=windows-1251>'
    );
    const data = new Uint8Array([...head, ...SOUP_1251]);
    expect(decodePage(data, 'text/html')).toMatch(/Супа$/);
  });

  it('ignores a meta tag that is only text inside a script or a quoted value', () => {
    const page = `<script>var m = '<meta charset="windows-1251">';</script><p title='<meta charset="windows-1251">'></p><meta charset="utf-8"><p>Супа</p>`;
    expect(decodePage(new TextEncoder().encode(page), 'text/html')).toBe(page);
  });

  it('gives up on a meta tag that never ends', () => {
    const data = new TextEncoder().encode('<meta charset="windows-1251"');
    expect(decodePage(data, 'text/html')).toBe('<meta charset="windows-1251"');
  });

  it('prefers the header to the meta tag', () => {
    const head = new TextEncoder().encode('<meta charset="utf-8">');
    const data = new Uint8Array([...head, ...SOUP_1251]);
    expect(decodePage(data, 'text/html; charset=windows-1251')).toMatch(
      /Супа$/
    );
  });

  it('falls back to UTF-8 for a charset it does not know', () => {
    const data = new TextEncoder().encode('Hi é');
    expect(decodePage(data, 'text/html; charset=nonsense-9')).toBe('Hi é');
  });
});
