/**
 * The profile of one user. The data can say something about health or belief
 * (allergies, diets), so every query is scoped by the user's id and nothing
 * here is logged.
 */
import { eq } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { profiles, users } from '@/lib/db/schema';
import type { AppLocale } from '@/i18n/routing';
import type { ProfileInput } from './profile-input';
import {
  emptyProfileValues,
  NUMBER_FIELDS,
  type ProfileFormValues,
} from './profile-values';

type ProfileRow = typeof profiles.$inferSelect;

const toFormValues = (
  row: ProfileRow,
  language: AppLocale
): ProfileFormValues => {
  const values: ProfileFormValues = {
    ...emptyProfileValues(language),
    diets: row.diets,
    allergies: row.allergies,
    likedIngredientIds: row.likedIngredientIds,
    dislikedIngredientIds: row.dislikedIngredientIds,
    excludedIngredientIds: row.excludedIngredientIds,
    likedCuisines: row.likedCuisines.join(', '),
    avoidedMethods: row.avoidedMethods,
    preferredMethods: row.preferredMethods,
    spiceLevel: row.spiceLevel ?? '',
    skillLevel: row.skillLevel ?? '',
    unitSystem: row.unitSystem ?? '',
  };
  for (const field of NUMBER_FIELDS) values[field] = String(row[field] ?? '');
  return values;
};

/**
 * The form values of the user's profile. Before the first save every field is
 * empty and the language is the one of the page, not the account's default,
 * so saving does not move the user to another language by surprise.
 */
export const loadProfileValues = async (
  userId: string,
  savedLanguage: AppLocale,
  pageLanguage: AppLocale
): Promise<ProfileFormValues> => {
  const [row] = await getDb()
    .select()
    .from(profiles)
    .where(eq(profiles.userId, userId))
    .limit(1);
  return row
    ? toFormValues(row, savedLanguage)
    : emptyProfileValues(pageLanguage);
};

/** Writes the whole profile and the user's language together. */
export const saveProfile = async (
  userId: string,
  { language, ...fields }: ProfileInput
): Promise<void> => {
  await getDb().transaction(async tx => {
    await tx
      .insert(profiles)
      .values({ userId, ...fields })
      .onConflictDoUpdate({
        target: profiles.userId,
        set: { ...fields, updatedAt: new Date() },
      });
    await tx
      .update(users)
      .set({ locale: language, updatedAt: new Date() })
      .where(eq(users.id, userId));
  });
};
