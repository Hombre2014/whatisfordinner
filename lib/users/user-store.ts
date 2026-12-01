import { eq } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { users, type NewUserRow, type UserRow } from '@/lib/db/schema';

/**
 * Creates the user, or updates it if the Clerk id is already known. A single
 * statement, so webhook retries and a sign-in racing a webhook are both safe.
 * The locale is only set on creation: Clerk rarely knows it, so an update must
 * not overwrite a language the user chose in the app.
 */
export const upsertUser = async (values: NewUserRow): Promise<UserRow> => {
  const [row] = await getDb()
    .insert(users)
    .values(values)
    .onConflictDoUpdate({
      target: users.clerkUserId,
      set: {
        email: values.email,
        displayName: values.displayName,
        updatedAt: new Date(),
      },
    })
    .returning();
  return row;
};

/** Finds a user by Clerk id. */
export const findUserByClerkId = async (
  clerkUserId: string
): Promise<UserRow | undefined> => {
  const [row] = await getDb()
    .select()
    .from(users)
    .where(eq(users.clerkUserId, clerkUserId))
    .limit(1);
  return row;
};

/** Deletes a user. Deleting one that does not exist is not an error. */
export const deleteUserByClerkId = async (
  clerkUserId: string
): Promise<void> => {
  await getDb().delete(users).where(eq(users.clerkUserId, clerkUserId));
};
