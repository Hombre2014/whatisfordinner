import { isHttpUrl } from './recipe-input';

/** Query parameters that only track where a visitor came from. */
const TRACKING_PARAMS = /^(utm_.*|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid)$/i;

/**
 * A form of a web link that is the same for every way of writing the same
 * page, so the importer can tell that a recipe is already in the library. The
 * result is only compared, never opened: the original link is what the user
 * sees. It drops the fragment and tracking parameters, ignores `http` versus
 * `https`, lowercases the host (`URL` does this), sorts the remaining
 * parameters and removes a trailing slash. Returns `null` for anything that
 * is not a web link.
 */
export const normalizeSourceUrl = (input: string): string | null => {
  const value = input.trim();
  if (value === '' || !isHttpUrl(value)) return null;

  const url = new URL(value);
  const kept = [...url.searchParams.entries()]
    .filter(([name]) => !TRACKING_PARAMS.test(name))
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const search = new URLSearchParams(kept).toString();
  const path = url.pathname.replace(/\/+$/, '');

  return `https://${url.host}${path}${search === '' ? '' : `?${search}`}`;
};
