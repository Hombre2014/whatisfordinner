import { z } from 'zod';
import { MAX_URL_LENGTH, isHttpUrl } from '../recipe-input';
import type { ImportError } from './read-recipe-page';

/**
 * The most bytes of pasted page HTML (UTF-8, so Cyrillic counts two a
 * character), the same as the largest page that is downloaded. It travels in
 * the form body, which Next limits to 3 MB, so one copy of it must fit with
 * room to spare: the form state sent with every submit no longer carries the
 * pasted text.
 */
export const MAX_PASTED_HTML_BYTES = 2 * 1024 * 1024;

/** Why an import did not save a recipe; the form shows a translated text. */
export type ImportFormError =
  ImportError | 'urlRequired' | 'duplicate' | 'saveFailed';

/** What the import form shows after a submit that did not save a recipe. */
export interface ImportFormState {
  error: ImportFormError | null;
  /** The recipe the user already has from this page (with `duplicate`). */
  duplicateId: string | null;
  /**
   * The submitted link, so the form can be filled in again. The pasted HTML is
   * not sent back: the form keeps it itself, and echoing it would put a second
   * copy in the next request.
   */
  url: string;
  /** Changes on every submit, so the form can be remounted with the values. */
  attempt: number;
}

export const EMPTY_IMPORT_FORM_STATE: ImportFormState = {
  error: null,
  duplicateId: null,
  url: '',
  attempt: 0,
};

const text = (data: FormData, key: string) => {
  const value = data.get(key);
  return typeof value === 'string' ? value : '';
};

/** Reads the submitted form as plain strings. Nothing is trusted yet. */
export const readImportForm = (data: FormData) => ({
  url: text(data, 'url').trim(),
  html: text(data, 'html'),
});

export type CheckedImportForm =
  | { ok: true; mode: 'link'; url: string }
  | { ok: true; mode: 'html'; html: string; url: string }
  | { ok: false; error: ImportFormError };

/** A web link without a password in it (it would be stored and shown). */
const isUsableLink = (url: string): boolean => {
  if (!isHttpUrl(url)) return false;
  const { username, password } = new URL(url);
  return username === '' && password === '';
};

/** Counted in bytes; the length in characters is a cheap first check. */
const fitsPasteLimit = (html: string): boolean =>
  html.length <= MAX_PASTED_HTML_BYTES &&
  new TextEncoder().encode(html).length <= MAX_PASTED_HTML_BYTES;

/** The rules for what the form sends. An empty link is allowed here. */
const importFormSchema = z.object({
  url: z
    .string()
    .max(MAX_URL_LENGTH)
    .refine(url => url === '' || isUsableLink(url)),
  html: z.string().refine(fitsPasteLimit),
});

/**
 * Decides what the form asks for. With pasted HTML the page is not fetched,
 * and the link is only an optional note of where the recipe came from; without
 * it the link is required. A link must be a web link either way.
 */
export const checkImportForm = (values: {
  url: string;
  html: string;
}): CheckedImportForm => {
  const parsed = importFormSchema.safeParse(values);
  if (!parsed.success) {
    const badLink = parsed.error.issues.some(issue => issue.path[0] === 'url');
    return { ok: false, error: badLink ? 'invalidUrl' : 'tooLarge' };
  }

  const { url, html } = parsed.data;
  if (html.trim() === '') {
    return url === ''
      ? { ok: false, error: 'urlRequired' }
      : { ok: true, mode: 'link', url };
  }
  return { ok: true, mode: 'html', html, url };
};
