'use server';

import { revalidatePath } from 'next/cache';
import { saveProfileForm } from '@/lib/profile/profile-save';
import type { ProfileFormState } from '@/lib/profile/profile-values';
import { readFormLocale } from '@/lib/recipes/form-locale';
import { requireCurrentUser } from '@/lib/users/require-user';

/** Saves the profile of the signed-in user. */
export async function saveProfileAction(
  previous: ProfileFormState,
  formData: FormData
): Promise<ProfileFormState> {
  const user = await requireCurrentUser();
  const state = await saveProfileForm(user.id, formData, previous);
  if (state.saved) revalidatePath(`/${readFormLocale(formData)}/profile`);
  return state;
}
