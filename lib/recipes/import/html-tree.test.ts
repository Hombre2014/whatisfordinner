import { describe, expect, it } from 'vitest';
import { parseHtmlTree, type HtmlElement, type HtmlNode } from './html-tree';

/** The element names under a node, in order, for compact assertions. */
const names = (element: HtmlElement): string[] =>
  element.children.flatMap((child: HtmlNode) =>
    child.kind === 'element' ? [child.name, ...names(child)] : []
  );

const find = (element: HtmlElement, name: string): HtmlElement | undefined => {
  for (const child of element.children) {
    if (child.kind !== 'element') continue;
    if (child.name === name) return child;
    const inner = find(child, name);
    if (inner) return inner;
  }
  return undefined;
};

const textOf = (node: HtmlNode): string =>
  node.kind === 'text' ? node.value : node.children.map(textOf).join('');

describe('parseHtmlTree', () => {
  it('builds nested elements with their attributes and text', () => {
    const root = parseHtmlTree(
      '<div class="box" data-x="1"><p property="name">Soup</p></div>'
    );

    const div = find(root, 'div');
    expect(div?.attributes.get('class')).toBe('box');
    expect(div?.attributes.get('data-x')).toBe('1');
    expect(find(root, 'p')?.attributes.get('property')).toBe('name');
    expect(textOf(root)).toBe('Soup');
  });

  it('keeps void elements from swallowing the elements after them', () => {
    const root = parseHtmlTree('<p><img src="a.jpg"><span>After</span></p>');

    expect(names(root)).toEqual(['p', 'img', 'span']);
    expect(find(root, 'span')?.children).toHaveLength(1);
  });

  it('treats self-closing tags as closed', () => {
    const root = parseHtmlTree('<div><meta content="x"/><span>In</span></div>');

    expect(names(root)).toEqual(['div', 'meta', 'span']);
  });

  it('closes an open list item when the next one starts', () => {
    const root = parseHtmlTree('<ul><li>one<li>two</ul>');

    const items = find(root, 'ul')?.children.filter(
      (child): child is HtmlElement => child.kind === 'element'
    );
    expect(items?.map(textOf)).toEqual(['one', 'two']);
  });

  it('closes an open list item through a paragraph left open inside it', () => {
    const root = parseHtmlTree('<ul><li><p>Salt<li><p>Oil</ul>');

    const list = find(root, 'ul');
    const items = list?.children.filter(
      (child): child is HtmlElement => child.kind === 'element'
    );
    expect(items?.map(child => child.name)).toEqual(['li', 'li']);
    expect(items?.map(textOf)).toEqual(['Salt', 'Oil']);
  });

  it('keeps the items of a nested list inside their own item', () => {
    const root = parseHtmlTree('<ul><li>A<ul><li>B</ul><li>C</ul>');

    const items = find(root, 'ul')?.children.filter(
      (child): child is HtmlElement => child.kind === 'element'
    );
    expect(items?.map(textOf)).toEqual(['AB', 'C']);
    expect(find(items?.[0] ?? root, 'ul')?.children).toHaveLength(1);
  });

  it('treats names that are inherited object properties as plain elements', () => {
    const root = parseHtmlTree(
      '<ul><li><constructor>a</constructor><valueof>b</valueof></li></ul>'
    );

    expect(names(root)).toEqual(['ul', 'li', 'constructor', 'valueof']);
    expect(textOf(root)).toBe('ab');
  });

  it('closes an open paragraph when a block starts', () => {
    const root = parseHtmlTree('<p>Text<div>Block</div>');

    expect(find(root, 'p')?.children.map(textOf)).toEqual(['Text']);
  });

  it('drops the content of scripts and styles', () => {
    const root = parseHtmlTree(
      '<p>a</p><script>var x = "<p>no</p>";</script><style>p{}</style><p>b</p>'
    );

    expect(textOf(root)).toBe('ab');
    expect(names(root)).toEqual(['p', 'script', 'style', 'p']);
  });

  it('ignores comments, doctype and end tags with nothing open', () => {
    const root = parseHtmlTree(
      '<!doctype html><!-- <p>hidden</p> --><span>shown</span></em>'
    );

    expect(names(root)).toEqual(['span']);
    expect(textOf(root)).toBe('shown');
  });

  it('keeps a "<" that is only text', () => {
    const root = parseHtmlTree('<p>1 < 2</p>');

    expect(textOf(root)).toBe('1 < 2');
  });

  it('keeps what came before a broken tag', () => {
    const root = parseHtmlTree('<p>Kept</p><div class="');

    expect(textOf(root)).toBe('Kept');
  });

  it('stops at the element limit', () => {
    const html = '<i></i>'.repeat(25000);

    expect(names(parseHtmlTree(html))).toHaveLength(20000);
  });

  it('stops nesting at the depth limit without losing the elements', () => {
    const html = '<b>'.repeat(100) + 'deep';

    const root = parseHtmlTree(html);
    expect(textOf(root)).toBe('deep');
    expect(names(root)).toHaveLength(100);
  });
});
