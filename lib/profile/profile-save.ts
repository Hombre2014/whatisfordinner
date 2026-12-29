import {
  findNonTextFields,
  readProfileForm,
  validateProfile,
} from './profile-input';
import { saveProfile } from './profile-store';
import type { ProfileFormState } from './profile-values';

/**
 * Saves the profile form of the signed-in user. The submitted values always
 * come back, so nothing is retyped after a mistake.
 */
export const saveProfileForm = async (
  userId: string,
  formData: FormData,
  previous: ProfileFormState
): Promise<ProfileFormState> => {
  const values = readProfileForm(formData);
  const state = {
    attempt: previous.attempt + 1,
    errors: {},
    saveFailed: false,
    saved: false,
    values,
  };
  const nonText = findNonTextFields(formData);
  if (Object.keys(nonText).length > 0) return { ...state, errors: nonText };
  const checked = validateProfile(values);
  if (!checked.ok) return { ...state, errors: checked.errors };
  try {
    await saveProfile(userId, checked.data);
  } catch {
    // Never log here: the error can carry allergies or diets.
    return { ...state, saveFailed: true };
  }
  return { ...state, saved: true };
};
