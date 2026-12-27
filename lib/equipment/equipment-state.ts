/** What the equipment forms show after a submit. Client-safe. */
import type { EquipmentKey } from './catalog';

/** An item the user named. */
export interface CustomEquipment {
  id: string;
  name: string;
}

/** The longest name of an item the user adds. */
export const MAX_EQUIPMENT_NAME_LENGTH = 50;

/** The outcome of saving the standard items; `null` before the first try. */
export type SaveEquipmentState =
  | { ok: true }
  | { ok: false; error: 'invalid' }
  /** `keys` is what was ticked, so that a retry does not lose it. */
  | { ok: false; error: 'saveFailed'; keys: EquipmentKey[] }
  | null;

/** The outcome of adding an item; `null` before the first try. */
export type AddEquipmentState = {
  /** Changes on every submit, so the form can be remounted. */
  attempt: number;
  error: 'invalid' | 'exists' | 'full' | 'saveFailed' | null;
  /** The typed name, kept when it was not added. */
  name: string;
} | null;

/** The outcome of removing an item; `null` before the first try. */
export type RemoveEquipmentState =
  { ok: true } | { ok: false; error: 'notFound' | 'deleteFailed' } | null;
