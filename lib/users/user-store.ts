import { eq, lt, sql } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import {
  deletedUsers,
  users,
  type NewUserRow,
  type UserRow,
} from '@/lib/db/schema';

type Transaction = Parameters<
  Parameters<ReturnType<typeof getDb>['transaction']>[0]
>[0];

/**
 * Serializes work on one Clerk user until the transaction ends, so a delete
 * and a delayed update that arrive together cannot interleave.
 */
const lockUser = (tx: Transaction, clerkUserId: string) =>
  tx.execute(sql`select pg_advisory_xact_lock(hashtext(${clerkUserId}))`);

/**
 * Creates the user, or updates it if the Clerk id is already known. A user
 * that was deleted stays deleted: Clerk can deliver an old create or update
 * event after the delete, so a tombstone is checked first and `null` is
 * returned without writing anything. An update only applies if its Clerk
 * snapshot is newer than the stored one, so a delayed older event (or a retry
 * of the same one) leaves the row as it is and the stored row is returned.
 * Webhook retries and a sign-in racing a webhook are both safe.
 * The locale is only set on creation: Clerk rarely knows it, so an update must
 * not overwrite a language the user chose in the app.
 */
export const upsertUser = async (values: NewUserRow): Promise<UserRow | null> =>
  getDb().transaction(async tx => {
    await lockUser(tx, values.clerkUserId);

    const [tombstone] = await tx
      .select({ clerkUserId: deletedUsers.clerkUserId })
      .from(deletedUsers)
      .where(eq(deletedUsers.clerkUserId, values.clerkUserId))
      .limit(1);
    if (tombstone) return null;

    const [row] = await tx
      .insert(users)
      .values(values)
      .onConflictDoUpdate({
        target: users.clerkUserId,
        set: {
          email: values.email,
          displayName: values.displayName,
          clerkUpdatedAt: values.clerkUpdatedAt,
          updatedAt: new Date(),
        },
        setWhere: lt(
          users.clerkUpdatedAt,
          values.clerkUpdatedAt ?? new Date(0)
        ),
      })
      .returning();
    if (row) return row;

    // The snapshot was not newer, so nothing was written: return what is stored.
    const [existing] = await tx
      .select()
      .from(users)
      .where(eq(users.clerkUserId, values.clerkUserId))
      .limit(1);
    return existing ?? null;
  });

/**
 * Creates the user only if no row exists, and never updates one. Used by the
 * sign-in fallback: the Clerk session data it holds can be older than what a
 * webhook just stored, so an existing row (including one that appeared after
 * the caller's own lookup) is returned untouched. Returns `null` for a user
 * that was deleted.
 */
export const insertUserIfMissing = async (
  values: NewUserRow
): Promise<UserRow | null> =>
  getDb().transaction(async tx => {
    await lockUser(tx, values.clerkUserId);

    const [tombstone] = await tx
      .select({ clerkUserId: deletedUsers.clerkUserId })
      .from(deletedUsers)
      .where(eq(deletedUsers.clerkUserId, values.clerkUserId))
      .limit(1);
    if (tombstone) return null;

    const [inserted] = await tx
      .insert(users)
      .values(values)
      .onConflictDoNothing({ target: users.clerkUserId })
      .returning();
    if (inserted) return inserted;

    // The row already existed: return what is stored.
    const [existing] = await tx
      .select()
      .from(users)
      .where(eq(users.clerkUserId, values.clerkUserId))
      .limit(1);
    return existing ?? null;
  });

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

/**
 * Deletes a user and records a tombstone so later, out-of-order events cannot
 * bring them back. Deleting one that does not exist is not an error.
 */
export const deleteUserByClerkId = async (
  clerkUserId: string
): Promise<void> => {
  await getDb().transaction(async tx => {
    await lockUser(tx, clerkUserId);
    await tx.insert(deletedUsers).values({ clerkUserId }).onConflictDoNothing();
    await tx.delete(users).where(eq(users.clerkUserId, clerkUserId));
  });
};
