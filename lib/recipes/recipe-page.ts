import { z } from 'zod';

/**
 * The last page of the library. The one limit for both reading `?page=` and
 * offering a "Next" link, so a link never points at a page that is refused.
 */
export const MAX_PAGE = 9999;

const pageSchema = z
  .string()
  // Digits only, with a length cap before the number check.
  .regex(/^[1-9]\d{0,6}$/)
  .transform(Number)
  .pipe(z.number().max(MAX_PAGE));

/**
 * Reads the `page` query parameter. The URL is user input, so anything that is
 * not a whole number from 1 to `MAX_PAGE` (or is repeated) gives the first
 * page.
 */
export const parsePage = (value: string | string[] | undefined): number => {
  const parsed = pageSchema.safeParse(value);
  return parsed.success ? parsed.data : 1;
};

/**
 * Reads the `favorites` query parameter. Only `?favorites=1` turns the
 * favorites filter on; anything else (or a repeated parameter) shows all
 * recipes.
 */
export const parseFavoritesFilter = (
  value: string | string[] | undefined
): boolean => value === '1';
