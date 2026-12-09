import { describe, expect, it } from 'vitest';
import { decodeEntities, htmlToLines, htmlToText } from './html-text';

describe('decodeEntities', () => {
  it.each([
    ['Salt &amp; pepper', 'Salt & pepper'],
    ['&lt;b&gt;', '<b>'],
    ['it&#39;s', "it's"],
    ['it&#x27;s', "it's"],
    ['180&deg;C', '180°C'],
    ['1&frac12; cups', '1½ cups'],
    ['a&nbsp;b', 'a b'],
    ['&AMP;', '&'],
    ['&unknown;', '&unknown;'],
    ['&#0;', '&#0;'],
    ['&#55357;', '&#55357;'],
    ['&#1114112;', '&#1114112;'],
    ['no entities', 'no entities'],
    ['Български &amp; домашен', 'Български & домашен'],
  ])('%j becomes %j', (input, expected) => {
    expect(decodeEntities(input)).toBe(expected);
  });

  it.each([
    ['&Eacute;clair', 'Éclair'],
    ['&eacute;clair', 'éclair'],
    ['&Ouml;l &ouml;l', 'Öl öl'],
    ['&LT;b&GT;', '<b>'],
    ['&QUOT;x&QUOT;', '"x"'],
  ])('keeps the case of the entity name: %j', (input, expected) => {
    expect(decodeEntities(input)).toBe(expected);
  });

  it.each([
    '&constructor;',
    '&toString;',
    '&hasOwnProperty;',
    '&valueOf;',
    '&__proto__;',
    '&Amp;',
    '&EACUTE;',
  ])('leaves %s as it is: it is not an entity', input => {
    expect(decodeEntities(input)).toBe(input);
  });

  it('decodes once, so a double-escaped entity stays an entity', () => {
    expect(decodeEntities('&amp;amp;')).toBe('&amp;');
  });
});

describe('htmlToLines', () => {
  it('removes tags and keeps the text', () => {
    expect(htmlToLines('<p>Mix <b>well</b>.</p>')).toEqual(['Mix well.']);
  });

  it('makes a line break of br, p, li and div ends', () => {
    expect(
      htmlToLines('<ul><li>One</li><li>Two</li></ul>Three<br/>Four<br>Five')
    ).toEqual(['One', 'Two', 'Three', 'Four', 'Five']);
  });

  it('splits on any kind of line break and drops blank lines', () => {
    expect(htmlToLines('a\r\n\r\nb\rc\n  \nd')).toEqual(['a', 'b', 'c', 'd']);
  });

  it('collapses runs of white space', () => {
    expect(htmlToLines('  a \t  b   c  ')).toEqual(['a b c']);
  });

  it('leaves nothing of a script tag but its text, as plain text', () => {
    const [text] = htmlToLines('Hi<script>alert(1)</script>');
    expect(text).not.toContain('<');
  });

  it('decodes entities after the tags are gone', () => {
    // An escaped tag is text: it must not be removed as if it were a tag.
    expect(htmlToLines('1 &lt; 2 &amp; 3 &gt; 2')).toEqual(['1 < 2 & 3 > 2']);
  });

  it.each([
    ['Use < 1 tsp salt; cook > 10 min.', 'Use < 1 tsp salt; cook > 10 min.'],
    ['Use <1 tsp salt; cook >10 min', 'Use <1 tsp salt; cook >10 min'],
    ['a << b >> c', 'a << b >> c'],
    ['5 < 6 and 7 > 3', '5 < 6 and 7 > 3'],
    ['Heat to <= 90 °C, then > 80', 'Heat to <= 90 °C, then > 80'],
    ['a < b', 'a < b'],
    ['a <', 'a <'],
    ['<', '<'],
  ])('keeps a comparison that is not a tag: %j', (input, expected) => {
    expect(htmlToLines(input)).toEqual([expected]);
  });

  it('removes a tag next to comparison text, and only the tag', () => {
    expect(htmlToLines('Use <b>< 1 tsp</b> salt; cook > 10 min')).toEqual([
      'Use < 1 tsp salt; cook > 10 min',
    ]);
  });

  it.each([
    ['<br>', 'a<br>b'],
    ['<br/>', 'a<br/>b'],
    ['<br />', 'a<br />b'],
    ['<BR>', 'a<BR>b'],
    ['</p>', 'a</p>b'],
    ['</ li >', 'a</ li >b'],
    ['</h2>', 'a</h2>b'],
  ])('breaks the line at %s', (_tag, input) => {
    expect(htmlToLines(input)).toEqual(['a', 'b']);
  });

  it.each([
    ['a comment', 'a<!-- note -->b', 'ab'],
    ['a doctype', 'a<!DOCTYPE html>b', 'ab'],
    ['a processing instruction', 'a<?xml version="1"?>b', 'ab'],
    ['an attribute', 'a<span class="x">b</span>', 'ab'],
    ['a tag with a newline in it', 'a<span\nclass="x">b', 'ab'],
  ])('still removes %s', (_name, input, expected) => {
    expect(htmlToLines(input)).toEqual([expected]);
  });

  it('keeps the text after a tag that never ends', () => {
    expect(htmlToLines('a <b never ends')).toEqual(['a <b never ends']);
    expect(htmlToLines('<p>a</p> then <b')).toEqual(['a', 'then <b']);
  });

  it.each([
    ['<', '<'],
    ['< ', '< '],
    ['<a', '<a'],
    ['</', '</'],
    ['<a ', '<a '],
    ['<!', '<!'],
    ['<br', '<br'],
  ])('stays fast on a long run of %j (no `>` anywhere)', (_name, unit) => {
    const started = Date.now();
    htmlToLines(unit.repeat(1_000_000));
    expect(Date.now() - started).toBeLessThan(3000);
  });

  it.each([
    ['<', '>'],
    ['<a', '>'],
    ['<br', '/>'],
    ['</p', '>'],
  ])('stays fast on many %j tags that do end', (open, close) => {
    const started = Date.now();
    htmlToLines((open + close).repeat(300_000));
    htmlToLines(open.repeat(300_000) + close);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it.each([
    ['Mix <span title="a > b">well</span>.', 'Mix well.'],
    ["Mix <span title='a > b'>well</span>.", 'Mix well.'],
    ['Mix <a href="x?a=1&b=2>3" class="c">well</a>.', 'Mix well.'],
    ['Mix <span data-x=">">well</span>.', 'Mix well.'],
  ])('finds the end of a tag outside quoted values: %j', (input, expected) => {
    expect(htmlToLines(input)).toEqual([expected]);
  });

  it('keeps comparison text next to a tag with a quoted >', () => {
    expect(htmlToLines('<b title="a > b">Use < 1 tsp</b> and > 2')).toEqual([
      'Use < 1 tsp and > 2',
    ]);
  });

  it.each([
    ['Salt <!-- it\'s "quoted --> and pepper', 'Salt and pepper'],
    ['Salt <!-- a > b --> and pepper', 'Salt and pepper'],
    ['Salt <!-- a="oops --> and pepper', 'Salt and pepper'],
    ["Salt <!-- a='oops --> and <b>pepper</b>", 'Salt and pepper'],
    ['Salt <!-- <b>no</b> --> and pepper', 'Salt and pepper'],
    ['Salt <!--> and pepper', 'Salt and pepper'],
    ['Salt <!---> and pepper', 'Salt and pepper'],
    ['Salt <!-- one --> and <!-- two --> pepper', 'Salt and pepper'],
    ['<!-- a "quote --><b title="x > y">Salt</b>', 'Salt'],
  ])('removes the whole comment: %j', (input, expected) => {
    expect(htmlToLines(input)).toEqual([expected]);
  });

  it('keeps text after a comment that never closes', () => {
    expect(htmlToLines('Salt <!-- never closed')).toEqual([
      'Salt <!-- never closed',
    ]);
  });

  it('stays fast on many comments', () => {
    const started = Date.now();
    htmlToLines('<!-- a -->'.repeat(300_000));
    htmlToLines('<!-- '.repeat(300_000));
    htmlToLines('<!--"-->'.repeat(300_000));
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it('keeps the rest as text when a quote never closes', () => {
    expect(htmlToLines('a <b title="oops>text')).toEqual([
      'a <b title="oops>text',
    ]);
  });

  it('stays fast on many tags with unfinished quotes', () => {
    const started = Date.now();
    htmlToLines('<b a="'.repeat(200_000));
    htmlToLines("<b a='x' b=\"".repeat(100_000));
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it('returns no lines for nothing', () => {
    expect(htmlToLines('')).toEqual([]);
    expect(htmlToLines('<br><p></p>')).toEqual([]);
  });
});

describe('htmlToText', () => {
  it('joins the lines with spaces', () => {
    expect(htmlToText('<p>One</p><p>Two</p>')).toBe('One Two');
  });
});
