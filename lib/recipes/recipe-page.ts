import { z } from 'zod';

/** Only whole numbers from 1 to 9999, so a huge offset never reaches the DB. */
const pageSchema = z
  .string()
  .regex(/^[1-9]\d{0,3}$/)
  .transform(Number);

/**
 * Reads the `page` query parameter. The URL is user input, so anything that is
 * not a small positive whole number (or is repeated) gives the first page.
 */
export const parsePage = (value: string | string[] | undefined): number => {
  const parsed = pageSchema.safeParse(value);
  return parsed.success ? parsed.data : 1;
};
