/** An item expiring within this many days is shown as "soon". */
export const EXPIRING_SOON_DAYS = 3;

/**
 * `none` (no date), `expired` (the date has passed), `soon` (within
 * `EXPIRING_SOON_DAYS`) or `ok`.
 */
export type ExpiryState = 'none' | 'expired' | 'soon' | 'ok';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Today's date as `YYYY-MM-DD`, in UTC. Dates are compared as calendar days,
 * so the server and the user can differ by a time zone without an item
 * switching state at the wrong hour.
 */
export const todayIsoDate = (now: Date = new Date()): string =>
  now.toISOString().slice(0, 10);

/** Whole days from `today` to `expiresOn` (negative once it has passed). */
export const daysUntil = (expiresOn: string, today: string): number => {
  const from = Date.parse(`${today}T00:00:00Z`);
  const to = Date.parse(`${expiresOn}T00:00:00Z`);
  return Math.round((to - from) / DAY_MS);
};

/** The expiry state of an item on `today`. */
export const expiryState = (
  expiresOn: string | null,
  today: string
): ExpiryState => {
  if (expiresOn === null) return 'none';
  const days = daysUntil(expiresOn, today);
  if (days < 0) return 'expired';
  if (days <= EXPIRING_SOON_DAYS) return 'soon';
  return 'ok';
};
