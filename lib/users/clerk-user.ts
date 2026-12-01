import { z } from 'zod';
import type { NewUserRow } from '@/lib/db/schema';

/** The few Clerk fields the app keeps, whatever their source. */
export interface ClerkUserInput {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  /** BCP-47 tag such as `bg-BG`, if Clerk knows one. */
  locale: string | null;
  /** When Clerk last changed this user; orders out-of-order events. */
  updatedAt: Date;
}

/** The part of a Clerk `user.created` / `user.updated` payload we read. */
const webhookUserSchema = z.object({
  id: z.string().min(1),
  primary_email_address_id: z.string().nullable(),
  email_addresses: z.array(
    z.object({ id: z.string(), email_address: z.string().min(1) })
  ),
  first_name: z.string().nullable(),
  last_name: z.string().nullable(),
  username: z.string().nullable(),
  locale: z.string().nullable().optional(),
  /** Milliseconds since the epoch. */
  updated_at: z.number().int().nonnegative(),
});

/** The part of a Clerk `user.deleted` payload we read. */
const webhookDeletedSchema = z.object({ id: z.string().min(1) });

/**
 * Validates the `data` of a user webhook event. Returns `null` when it is
 * malformed or has no usable email address.
 */
export const parseWebhookUser = (data: unknown): ClerkUserInput | null => {
  const parsed = webhookUserSchema.safeParse(data);
  if (!parsed.success) return null;

  const { email_addresses: emails, primary_email_address_id: primaryId } =
    parsed.data;
  const email = (emails.find(item => item.id === primaryId) ?? emails[0])
    ?.email_address;
  if (!email) return null;

  return {
    id: parsed.data.id,
    email,
    firstName: parsed.data.first_name,
    lastName: parsed.data.last_name,
    username: parsed.data.username,
    locale: parsed.data.locale ?? null,
    updatedAt: new Date(parsed.data.updated_at),
  };
};

/** Returns the Clerk user id of a `user.deleted` payload, or `null`. */
export const parseDeletedUserId = (data: unknown): string | null => {
  const parsed = webhookDeletedSchema.safeParse(data);
  return parsed.success ? parsed.data.id : null;
};

/** Maps a BCP-47 tag to a supported app locale; anything else is English. */
const toAppLocale = (tag: string | null): NewUserRow['locale'] =>
  tag?.toLowerCase().startsWith('bg') ? 'bg' : 'en';

/** Builds the `users` row values from a Clerk user. */
export const toUserValues = (user: ClerkUserInput): NewUserRow => {
  const fullName = [user.firstName, user.lastName]
    .filter(Boolean)
    .join(' ')
    .trim();
  return {
    clerkUserId: user.id,
    email: user.email,
    // Names are optional in Clerk, but the column is not, so fall back to the
    // username and then to the part of the email before the `@`.
    displayName: fullName || user.username || user.email.split('@')[0],
    locale: toAppLocale(user.locale),
    clerkUpdatedAt: user.updatedAt,
  };
};
