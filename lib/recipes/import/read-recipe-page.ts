import type { AppLocale } from '@/i18n/routing';
import { safeFetch, type SafeFetchErrorCode } from '@/lib/net/safe-fetch';
import { decodePage } from './decode-page';
import { extractJsonLdBlocks, findRecipeNode } from './extract-json-ld';
import { findMarkupRecipeNode } from './extract-markup-recipe';
import { readHtmlLanguage } from './html-tag';
import { mapRecipe, type MappedRecipe } from './map-recipe';

/** The largest page that is read (also the cap on pasted HTML, in bytes). */
export const MAX_PAGE_BYTES = 2 * 1024 * 1024;

/** Why a page could not be turned into a recipe. */
export type ImportError =
  | 'invalidUrl'
  | 'unreachable'
  | 'timeout'
  | 'refused'
  | 'notHtml'
  | 'tooLarge'
  | 'noRecipe'
  | 'invalidRecipe';

export type FetchedPage =
  { ok: true; html: string; url: string } | { ok: false; error: ImportError };

/**
 * What the user can be told. A private or unknown address is just "cannot be
 * reached": the answer must not tell which internal hosts exist.
 */
const ERROR_FOR: Record<SafeFetchErrorCode, ImportError> = {
  invalidUrl: 'invalidUrl',
  blockedAddress: 'unreachable',
  dnsFailed: 'unreachable',
  networkError: 'unreachable',
  tooManyRedirects: 'unreachable',
  timeout: 'timeout',
  badStatus: 'refused',
  badContentType: 'notHtml',
  tooLarge: 'tooLarge',
};

/** Downloads a recipe page with the safe fetcher and decodes it. */
export const fetchRecipePage = async (link: string): Promise<FetchedPage> => {
  const fetched = await safeFetch(link, {
    maxBytes: MAX_PAGE_BYTES,
    contentTypes: ['text/html', 'application/xhtml+xml'],
    accept: 'text/html,application/xhtml+xml;q=0.9',
  });
  if (!fetched.ok) return { ok: false, error: ERROR_FOR[fetched.error] };
  return {
    ok: true,
    html: decodePage(fetched.body, fetched.contentTypeHeader),
    url: fetched.url,
  };
};

/**
 * Reads the recipe out of the text of a page, whether it was downloaded or
 * pasted by the user. `pageUrl` (when known) resolves a relative picture
 * address; `sourceUrl` is the link kept with the recipe (`''` for none).
 */
export const readRecipeFromHtml = (
  html: string,
  context: { pageUrl: string | null; sourceUrl: string; uiLocale: AppLocale }
): MappedRecipe | { ok: false; error: 'noRecipe' } => {
  // JSON-LD is the norm; RDFa and microdata are the fallback for pages without it.
  const node =
    findRecipeNode(extractJsonLdBlocks(html)) ?? findMarkupRecipeNode(html);
  if (!node) return { ok: false, error: 'noRecipe' };

  return mapRecipe(node, {
    ...context,
    pageLanguage: readHtmlLanguage(html),
  });
};
