import { describe, expect, it } from 'vitest';
import { findOpeningTag, readHtmlLanguage, readOpeningTag } from './html-tag';

describe('readOpeningTag', () => {
  it('gives the end of the tag and its attributes by name', () => {
    const html = '<p class="a b" id=x data-n=\'1\' hidden>text';
    const tag = readOpeningTag(html, 2);

    expect(tag?.end).toBe(html.indexOf('>'));
    expect(Object.fromEntries(tag?.attributes ?? [])).toEqual({
      class: 'a b',
      id: 'x',
      'data-n': '1',
      hidden: '',
    });
  });

  it('lower-cases names and skips a `/` between attributes', () => {
    const tag = readOpeningTag('<br CLASS="a"/ id=b/>', 3);
    expect(tag?.attributes.get('class')).toBe('a');
    // As in a browser, an unquoted value runs to the next space or `>`.
    expect(tag?.attributes.get('id')).toBe('b/');
  });

  it('is null for a tag that never ends', () => {
    expect(readOpeningTag('<p class="a"', 2)).toBeNull();
    expect(readOpeningTag('<p class="a', 2)).toBeNull();
  });
});

describe('findOpeningTag', () => {
  const find = (html: string, name: string, from = 0) => {
    const found = findOpeningTag(html, name, from);
    return found === null ? null : html.slice(found.index, found.nameEnd);
  };

  it('finds a tag by its whole name, in any case', () => {
    expect(find('<p>a</p><SCRIPT src=x>', 'script')).toBe('<SCRIPT');
    expect(find('<scripts><script-x><script>', 'script')).toBe('<script');
    expect(find('<meta charset=x>', 'meta')).toBe('<meta');
  });

  it('returns where the name ends, to read the attributes from', () => {
    const html = '<p><meta charset="x">';
    const found = findOpeningTag(html, 'meta');
    expect(found).toEqual({ index: 3, nameEnd: 8 });
  });

  it('goes on from a given position', () => {
    const html = '<meta a=1><meta a=2>';
    const first = findOpeningTag(html, 'meta');
    expect(first?.index).toBe(0);
    expect(findOpeningTag(html, 'meta', first!.nameEnd)?.index).toBe(10);
    expect(findOpeningTag(html, 'meta', 11)).toBeNull();
  });

  it.each([
    ['a comment', '<!-- <meta a=1> --><meta a=2>'],
    ['an empty comment', '<!--><meta a=2>'],
    ['a quoted attribute value', `<p title='<meta a=1>'><meta a=2>`],
    ['a style element', '<style>x { } /* <meta a=1> */</style><meta a=2>'],
    ['a script element', `<script>var s = '<meta a=1>';</script><meta a=2>`],
    ['a textarea', '<textarea><meta a=1></textarea><meta a=2>'],
    ['a title', '<title><meta a=1></title><meta a=2>'],
    [
      'an end tag, a doctype and an instruction',
      '</meta><!DOCTYPE meta><?meta?><meta a=2>',
    ],
    ['text that is not a tag', '1 < 2 <3 << <meta a=2>'],
  ])('does not see a tag inside %s', (_name, html) => {
    const found = findOpeningTag(html, 'meta');
    expect(html.slice(found!.nameEnd, found!.nameEnd + 4)).toBe(' a=2');
  });

  it('is not fooled by a comment marker inside a quoted attribute', () => {
    // The `<!--` is part of the value; a later `-->` must not end a "comment".
    const html = '<div title="<!--"></div><meta a=2><p>--></p>';
    expect(find(html, 'meta')).toBe('<meta');
  });

  it.each([
    ['a comment that never ends', '<!-- <meta a=1>'],
    ['a tag that never ends', '<p title="x" <meta a=1>'],
    ['a quote that never closes', '<p title="x><meta a=1>'],
    ['a style that never ends', '<style><meta a=1>'],
    ['nothing at all', '<p>text</p>'],
    ['an empty page', ''],
  ])('gives null for %s', (_name, html) => {
    expect(findOpeningTag(html, 'meta')).toBeNull();
  });

  it('is fast on hostile pages', () => {
    const started = Date.now();
    findOpeningTag('<!-- '.repeat(200_000), 'meta');
    findOpeningTag('<a b="'.repeat(200_000), 'meta');
    findOpeningTag('<'.repeat(1_000_000), 'meta');
    findOpeningTag('<!-- x -->'.repeat(200_000), 'meta');
    findOpeningTag('<p></p>'.repeat(200_000), 'meta');
    findOpeningTag('<style>'.repeat(200_000), 'meta');
    expect(Date.now() - started).toBeLessThan(1500);
  });
});

describe('readHtmlLanguage', () => {
  it.each([
    ['<html lang="bg">', 'bg'],
    ['<html lang="bg-BG">', 'bg-BG'],
    ["<HTML LANG='en_US'>", 'en_US'],
    ['<html lang=en>', 'en'],
    ['<html lang=" en ">', 'en'],
    ['<!DOCTYPE html><html class="x" lang="bg" dir="ltr"><head>', 'bg'],
    ['<html xml:lang="bg">', 'bg'],
    [
      '<html xmlns="http://www.w3.org/1999/xhtml" lang="bg" xml:lang="en">',
      'bg',
    ],
  ])('reads %j as %j', (html, expected) => {
    expect(readHtmlLanguage(html)).toBe(expected);
  });

  it.each([
    ['data-lang before lang', '<html data-lang="bg" lang="en">', 'en'],
    ['data-lang only', '<html data-lang="bg">', null],
    ['x-lang only', '<html x-lang=bg>', null],
    ['a language inside another value', '<html data-x=\'lang="bg"\'>', null],
    ['a > inside an earlier value', '<html data-n=">" lang="bg">', 'bg'],
    ['the first lang when there are two', '<html lang="en" lang="bg">', 'en'],
  ])(
    'does not take another attribute for lang: %s',
    (_name, html, expected) => {
      expect(readHtmlLanguage(html)).toBe(expected);
    }
  );

  it.each([
    [''],
    ['<p>no html element</p>'],
    ['<html>'],
    ['<html lang="">'],
    ['<html lang="not a language">'],
    ['<html lang="1234">'],
    ['<html lang="bg"'],
    ['<htmlx lang="bg">'],
  ])('is null for %j', html => {
    expect(readHtmlLanguage(html)).toBeNull();
  });

  it.each([
    [
      'a commented-out tag first',
      '<!-- <html lang="bg"> --><html lang="en">',
      'en',
    ],
    ['only a commented-out tag', '<!-- <html lang="bg"> -->', null],
    [
      'a comment with the tag after it',
      '<!--x--><!-- y --><html lang="de">',
      'de',
    ],
    ['a comment that never ends', '<!-- <html lang="bg">', null],
    ['an empty comment', '<!--><html lang="fr">', 'fr'],
  ])('skips comments: %s', (_name, html, expected) => {
    expect(readHtmlLanguage(html)).toBe(expected);
  });

  it.each([
    [
      'a quoted marker',
      '<body data-x="<html lang=\'bg\'>"><html lang="en">',
      'en',
    ],
    [
      'a style element',
      '<style>/* <html lang="bg"> */</style><html lang="en">',
      'en',
    ],
  ])('does not take a tag inside %s', (_name, html, expected) => {
    // The real `<html>` comes second here only to show the first is skipped.
    expect(readHtmlLanguage(html)).toBe(expected);
  });

  it('is fast on a page of unfinished tags', () => {
    const started = Date.now();
    readHtmlLanguage('<html a="'.repeat(200_000));
    readHtmlLanguage('<html '.repeat(200_000));
    expect(Date.now() - started).toBeLessThan(1000);
  });
});
