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
