import { getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import type { UserRow } from '@/lib/db/schema';
import { getOrCreateCurrentUser } from './current-user';

/**
 * The signed-in user's row, for pages that need one. A visitor (or a user
 * Clerk no longer knows) is sent to the sign-in page of their language; the
 * proxy normally does this first, but a page must not rely on that alone.
 */
export const requireCurrentUser = async (): Promise<UserRow> => {
  const user = await getOrCreateCurrentUser();
  return user ?? redirect({ href: '/sign-in', locale: await getLocale() });
};
