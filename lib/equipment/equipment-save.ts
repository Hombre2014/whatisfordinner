import { z } from 'zod';
import { EQUIPMENT_KEYS } from './catalog';
import {
  MAX_EQUIPMENT_NAME_LENGTH,
  type AddEquipmentState,
  type RemoveEquipmentState,
  type SaveEquipmentState,
} from './equipment-state';
import {
  addCustomEquipment,
  removeCustomEquipment,
  setStandardEquipment,
} from './user-equipment';

const keysSchema = z.array(z.enum(EQUIPMENT_KEYS)).max(EQUIPMENT_KEYS.length);
const nameSchema = z.string().trim().min(1).max(MAX_EQUIPMENT_NAME_LENGTH);
const idSchema = z.uuid();

/** Saves the ticked standard items of the signed-in user. */
export const saveEquipment = async (
  userId: string,
  formData: FormData
): Promise<SaveEquipmentState> => {
  const keys = keysSchema.safeParse([...new Set(formData.getAll('equipment'))]);
  if (!keys.success) return { ok: false, error: 'invalid' };
  try {
    await setStandardEquipment(userId, keys.data);
  } catch {
    // Never log here: the error can carry connection details.
    return { ok: false, error: 'saveFailed', keys: keys.data };
  }
  return { ok: true };
};

/** Adds the item named in the form to the signed-in user's equipment. */
export const addEquipment = async (
  userId: string,
  formData: FormData,
  previous: AddEquipmentState
): Promise<AddEquipmentState> => {
  const attempt = (previous?.attempt ?? 0) + 1;
  const raw = formData.get('name');
  const typed = typeof raw === 'string' ? raw : '';
  const name = nameSchema.safeParse(raw);
  if (!name.success) return { attempt, error: 'invalid', name: typed };
  try {
    const outcome = await addCustomEquipment(userId, name.data);
    return outcome === 'added'
      ? { attempt, error: null, name: '' }
      : { attempt, error: outcome, name: typed };
  } catch {
    return { attempt, error: 'saveFailed', name: typed };
  }
};

/** Removes the item of the signed-in user that the form names. */
export const removeEquipment = async (
  userId: string,
  formData: FormData
): Promise<RemoveEquipmentState> => {
  const id = idSchema.safeParse(formData.get('id'));
  if (!id.success) return { ok: false, error: 'notFound' };
  try {
    return (await removeCustomEquipment(userId, id.data))
      ? { ok: true }
      : { ok: false, error: 'notFound' };
  } catch {
    return { ok: false, error: 'deleteFailed' };
  }
};
