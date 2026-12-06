import { MAX_URL_LENGTH, isHttpUrl } from '../recipe-input';
import type { ImportError } from './read-recipe-page';

/**
 * The most characters of pasted page HTML. Pages are read up to 2 MB when
 * downloaded; a paste is held to less because it travels in the form body
 * (3 MB at most, and Cyrillic takes two bytes a character).
 */
export const MAX_PASTED_HTML_CHARS = 1_000_000;

/** Why an import did not save a recipe; the form shows a translated text. */
export type ImportFormError =
  ImportError | 'urlRequired' | 'duplicate' | 'saveFailed';

/** What the import form shows after a submit that did not save a recipe. */
export interface ImportFormState {
  error: ImportFormError | null;
  /** The recipe the user already has from this page (with `duplicate`). */
  duplicateId: string | null;
  /** The submitted text, so the form can be filled in again. */
  url: string;
  html: string;
  /** Changes on every submit, so the form can be remounted with the values. */
  attempt: number;
}

export const EMPTY_IMPORT_FORM_STATE: ImportFormState = {
  error: null,
  duplicateId: null,
  url: '',
  html: '',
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
  if (url.length > MAX_URL_LENGTH || !isHttpUrl(url)) return false;
  const { username, password } = new URL(url);
  return username === '' && password === '';
};

/**
 * Decides what the form asks for. With pasted HTML the page is not fetched,
 * and the link is only an optional note of where the recipe came from; without
 * it the link is required. A link must be a web link either way.
 */
export const checkImportForm = (values: {
  url: string;
  html: string;
}): CheckedImportForm => {
  const { url, html } = values;
  if (url !== '' && !isUsableLink(url)) {
    return { ok: false, error: 'invalidUrl' };
  }
  if (html.trim() === '') {
    return url === ''
      ? { ok: false, error: 'urlRequired' }
      : { ok: true, mode: 'link', url };
  }
  if (html.length > MAX_PASTED_HTML_CHARS) {
    return { ok: false, error: 'tooLarge' };
  }
  return { ok: true, mode: 'html', html, url };
};
