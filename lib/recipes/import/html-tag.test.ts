import { describe, expect, it } from 'vitest';
import { readHtmlLanguage, readOpeningTag } from './html-tag';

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

  it('is fast on a page of unfinished tags', () => {
    const started = Date.now();
    readHtmlLanguage('<html a="'.repeat(200_000));
    readHtmlLanguage('<html '.repeat(200_000));
    expect(Date.now() - started).toBeLessThan(1000);
  });
});
