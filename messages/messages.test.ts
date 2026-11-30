import { describe, expect, it } from 'vitest';
import bg from './bg.json';
import en from './en.json';

type Tree = { [key: string]: string | Tree };

/** Flattens nested messages to `{ 'Home.open': 'Open →', ... }`. */
const flatten = (tree: Tree, prefix = ''): Record<string, string> =>
  Object.entries(tree).reduce<Record<string, string>>(
    (flat, [key, value]) =>
      typeof value === 'string'
        ? { ...flat, [`${prefix}${key}`]: value }
        : { ...flat, ...flatten(value, `${prefix}${key}.`) },
    {}
  );

/**
 * The `<tag>` and `{argument}` tokens a message uses, sorted. Formatted
 * arguments such as `{count, number}` or `{n, plural, ...}` count by name, and
 * plural branches like `{one {...}}` are ignored (they differ per language).
 */
const tokens = (message: string) =>
  (message.match(/<\/?\w+>|\{\w+(?=\s*[,}])/g) ?? []).toSorted((a, b) =>
    a.localeCompare(b)
  );

const english = flatten(en);
const bulgarian = flatten(bg);

describe('tokens', () => {
  it('names formatted arguments and ignores plural branches', () => {
    expect(tokens('{count, number} items')).toEqual(['{count']);
    expect(
      tokens('{n, plural, one {# item} other {# items}} <b>x</b>')
    ).toEqual(['{n', '</b>', '<b>']);
    expect(tokens('{count, number}')).not.toEqual(tokens('{total, number}'));
  });
});

describe('translation files', () => {
  it('give Bulgarian exactly the same keys as English', () => {
    expect(Object.keys(bulgarian).toSorted()).toEqual(
      Object.keys(english).toSorted()
    );
  });

  it('leave no message empty', () => {
    for (const message of [
      ...Object.values(english),
      ...Object.values(bulgarian),
    ]) {
      expect(message.trim()).not.toBe('');
    }
  });

  it('use the same tags and placeholders in both languages', () => {
    for (const [key, message] of Object.entries(english)) {
      expect(tokens(bulgarian[key]), key).toEqual(tokens(message));
    }
  });
});
