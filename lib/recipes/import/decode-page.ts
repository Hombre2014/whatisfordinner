/**
 * Turns the bytes of a fetched page into text. Most pages are UTF-8, but older
 * sites still send windows-1251 and similar (Bulgarian ones too), so the
 * charset is read from the header, then from the first bytes of the page.
 */

const CHARSET_IN_HEADER = /charset\s*=\s*["']?([\w:.-]+)/i;
const CHARSET_IN_META = /<meta[^>]+charset\s*=\s*["']?([\w:.-]+)/i;
/** How far into the page a `<meta charset>` is looked for. */
const SNIFF_BYTES = 4096;

const makeDecoder = (label: string | undefined): TextDecoder | null => {
  if (!label) return null;
  try {
    return new TextDecoder(label);
  } catch {
    // An unknown label is not an error; the next source is tried.
    return null;
  }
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
  const fromMeta = makeDecoder(CHARSET_IN_META.exec(start)?.[1]);
  return (fromMeta ?? new TextDecoder('utf-8')).decode(bytes);
};
