import { auth, currentUser } from '@clerk/nextjs/server';
import type { UserRow } from '@/lib/db/schema';
import { toUserValues } from './clerk-user';
import { findUserByClerkId, insertUserIfMissing } from './user-store';

/**
 * Returns the signed-in user's `users` row, or `null` for a visitor. If the
 * Clerk webhook has not created the row yet (it can arrive late, and cannot
 * reach a local machine), it is created here from the Clerk session. Insert
 * only: if a webhook creates the row meanwhile, its newer data is kept.
 */
export const getOrCreateCurrentUser = async (): Promise<UserRow | null> => {
  const { userId } = await auth();
  if (!userId) return null;

  const existing = await findUserByClerkId(userId);
  if (existing) return existing;

  const clerkUser = await currentUser();
  const email = clerkUser?.primaryEmailAddress?.emailAddress;
  if (!clerkUser || !email) return null;

  return insertUserIfMissing(
    toUserValues({
      id: clerkUser.id,
      email,
      firstName: clerkUser.firstName,
      lastName: clerkUser.lastName,
      username: clerkUser.username,
      locale: null,
      updatedAt: new Date(clerkUser.updatedAt),
    })
  );
};
