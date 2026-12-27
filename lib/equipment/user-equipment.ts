import { and, asc, eq, isNotNull } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { userEquipment, users } from '@/lib/db/schema';
import { equipmentKeysOf, type EquipmentKey } from './catalog';
import type { CustomEquipment } from './equipment-state';

/** How many items of their own one user can add. */
export const MAX_CUSTOM_EQUIPMENT = 50;

/** What a user has: standard items, and items they named. */
export interface UserEquipment {
  keys: EquipmentKey[];
  custom: CustomEquipment[];
}

type Db = ReturnType<typeof getDb>;

const readEquipment = async (
  db: Pick<Db, 'select'>,
  userId: string
): Promise<UserEquipment> => {
  const rows = await db
    .select({
      id: userEquipment.id,
      key: userEquipment.key,
      customName: userEquipment.customName,
    })
    .from(userEquipment)
    .where(eq(userEquipment.userId, userId))
    .orderBy(asc(userEquipment.createdAt));
  return {
    keys: equipmentKeysOf(rows.flatMap(row => (row.key ? [row.key] : []))),
    custom: rows.flatMap(row =>
      row.customName ? [{ id: row.id, name: row.customName }] : []
    ),
  };
};

/** The user's equipment. Every query is scoped by the user's id. */
export const listUserEquipment = (userId: string): Promise<UserEquipment> =>
  readEquipment(getDb(), userId);

/** Replaces the user's standard items; their own items are not touched. */
export const setStandardEquipment = async (
  userId: string,
  keys: readonly EquipmentKey[]
): Promise<void> => {
  await getDb().transaction(async tx => {
    await tx
      .delete(userEquipment)
      .where(
        and(eq(userEquipment.userId, userId), isNotNull(userEquipment.key))
      );
    if (keys.length > 0) {
      await tx
        .insert(userEquipment)
        .values(keys.map(key => ({ userId, key })))
        // Two saves at the same moment can both try to add an item.
        .onConflictDoNothing();
    }
  });
};

/**
 * Adds an item the user named. A name they already have, in any letter case,
 * is not added again. Returns `full` when the user has the most allowed.
 */
export const addCustomEquipment = (
  userId: string,
  name: string
): Promise<'added' | 'exists' | 'full'> =>
  getDb().transaction(async tx => {
    // Additions of one user wait here for each other, so that two cannot both
    // pass the checks below. `no key update` does not block rows that only
    // reference the user, such as a new recipe.
    await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, userId))
      .for('no key update');
    const { custom } = await readEquipment(tx, userId);
    const wanted = name.toLocaleLowerCase();
    if (custom.some(item => item.name.toLocaleLowerCase() === wanted)) {
      return 'exists';
    }
    if (custom.length >= MAX_CUSTOM_EQUIPMENT) return 'full';
    await tx
      .insert(userEquipment)
      .values({ userId, customName: name })
      .onConflictDoNothing();
    return 'added';
  });

/** Removes one of the user's own items. `false` when there is none such. */
export const removeCustomEquipment = async (
  userId: string,
  itemId: string
): Promise<boolean> => {
  const rows = await getDb()
    .delete(userEquipment)
    .where(
      and(
        eq(userEquipment.id, itemId),
        eq(userEquipment.userId, userId),
        isNotNull(userEquipment.customName)
      )
    )
    .returning({ id: userEquipment.id });
  return rows.length > 0;
};
