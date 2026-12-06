/**
 * Turns the bytes of a fetched page into text. Most pages are UTF-8, but older
 * sites still send windows-1251 and similar (Bulgarian ones too), so the
 * charset is read from the header, then from the first bytes of the page.
 */

import { createTagFinder, readOpeningTag } from './html-tag';

const CHARSET_IN_HEADER = /charset\s*=\s*["']?([\w:.-]+)/i;
/** How far into the page a `<meta charset>` is looked for. */
const SNIFF_BYTES = 4096;
/** The most `<meta>` tags that are looked at. */
const MAX_META_TAGS = 50;

const makeDecoder = (label: string | undefined): TextDecoder | null => {
  if (!label) return null;
  try {
    return new TextDecoder(label);
  } catch {
    // An unknown label is not an error; the next source is tried.
    return null;
  }
};

/**
 * The charset a `<meta>` tag declares: a `charset` attribute, or the `content`
 * of `http-equiv="Content-Type"`. Attributes are read by their whole names, so
 * text like `data-note="charset=x"` declares nothing.
 */
const charsetFromMeta = (start: string): string | undefined => {
  const nextMeta = createTagFinder(start, /<meta\b/gi);
  let position = 0;
  for (let count = 0; count < MAX_META_TAGS; count++) {
    const meta = nextMeta(position);
    if (!meta) return undefined;
    const tag = readOpeningTag(start, meta.index + meta[0].length);
    if (!tag) return undefined;
    position = tag.end;

    const charset = tag.attributes.get('charset')?.trim();
    if (charset) return charset;
    if (
      tag.attributes.get('http-equiv')?.trim().toLowerCase() === 'content-type'
    ) {
      const declared = CHARSET_IN_HEADER.exec(
        tag.attributes.get('content') ?? ''
      );
      if (declared) return declared[1];
    }
  }
  return undefined;
};

/** The page as text, in the charset it declares (UTF-8 if none is known). */
export const decodePage = (
  bytes: Uint8Array,
  contentTypeHeader: string
): string => {
  const fromHeader = makeDecoder(
    CHARSET_IN_HEADER.exec(contentTypeHeader)?.[1]
  );
  if (fromHeader) return fromHeader.decode(bytes);

  // Latin-1 reads every byte, so the ASCII tag is found whatever the charset.
  const start = new TextDecoder('latin1').decode(
    bytes.subarray(0, SNIFF_BYTES)
  );
  const fromMeta = makeDecoder(charsetFromMeta(start));
  return (fromMeta ?? new TextDecoder('utf-8')).decode(bytes);
};
