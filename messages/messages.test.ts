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

/** The `<tag>` and `{placeholder}` tokens a message uses, sorted. */
const tokens = (message: string) =>
  (message.match(/<\/?\w+>|\{\w+\}/g) ?? []).toSorted((a, b) =>
    a.localeCompare(b)
  );

const english = flatten(en);
const bulgarian = flatten(bg);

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
