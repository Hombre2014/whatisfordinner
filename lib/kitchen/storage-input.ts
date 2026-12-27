import { z } from 'zod';
import { STORAGE_LOCATIONS, type StorageLocation } from './storage-locations';
import { UNIT_KEYS, type UnitKey } from '@/lib/ingredients/units';

/** Limits for an item in the fridge, the pantry or the freezer. */
export const MAX_STORAGE_NAME_LENGTH = 100;
/** The largest quantity the form accepts (the column holds more). */
export const MAX_STORAGE_QUANTITY = 1_000_000;

/** The fields of the form, as the user typed them (all text). */
export interface StorageFormValues {
  location: string;
  name: string;
  quantity: string;
  unit: string;
  expiresOn: string;
  ingredientId: string;
}

/** The fields that can be wrong, each with the message key to show. */
export type StorageFieldError =
  'location' | 'name' | 'quantity' | 'unit' | 'expiresOn' | 'ingredientId';

/** What is stored for one item, after the checks. */
export interface StorageItemInput {
  location: StorageLocation;
  name: string;
  quantity: number | null;
  unit: UnitKey | null;
  /** `YYYY-MM-DD`, or `null` for no expiry date. */
  expiresOn: string | null;
  /** The dictionary ingredient picked in the form, or `null` to match by name. */
  ingredientId: string | null;
}

const uuidSchema = z.uuid();
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const QUANTITY_PATTERN = /^\d+(?:\.\d{1,3})?$/;

/** A submitted field: text, or `null` when the form did not send it. */
const rawField = z.string().nullable();
const rawFormSchema = z.object({
  location: rawField,
  name: rawField,
  quantity: rawField,
  unit: rawField,
  expiresOn: rawField,
  ingredientId: rawField,
});

const FIELDS = rawFormSchema.keyof().options;

/**
 * Reads the form as text. A field that is not text (a file, say) is reported
 * in `errors`, so it can never pass as an empty, optional field.
 */
export const readStorageForm = (
  data: FormData
): {
  values: StorageFormValues;
  errors: Partial<Record<StorageFieldError, true>>;
} => {
  const raw = Object.fromEntries(FIELDS.map(name => [name, data.get(name)]));
  const parsed = rawFormSchema.safeParse(raw);
  const errors: Partial<Record<StorageFieldError, true>> = {};
  for (const issue of parsed.error?.issues ?? []) {
    errors[issue.path[0] as StorageFieldError] = true;
  }
  const text = (name: StorageFieldError): string => {
    const value = raw[name];
    return typeof value === 'string' ? value.trim() : '';
  };
  return {
    values: {
      location: text('location'),
      name: text('name'),
      quantity: text('quantity'),
      unit: text('unit'),
      expiresOn: text('expiresOn'),
      ingredientId: text('ingredientId'),
    },
    errors,
  };
};

/** Whether `value` is a real calendar date, such as 2026-02-28 (not 02-30). */
export const isCalendarDate = (value: string): boolean => {
  if (!DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
};

/**
 * A quantity typed with a point or a comma: "1.5", "1,5", "250". Empty means
 * no quantity. Returns `undefined` when it is not a usable amount.
 */
const readQuantity = (value: string): number | null | undefined => {
  if (value === '') return null;
  const normalized = value.replace(',', '.');
  if (!QUANTITY_PATTERN.test(normalized)) return undefined;
  const amount = Number(normalized);
  if (amount <= 0 || amount > MAX_STORAGE_QUANTITY) return undefined;
  return amount;
};

export type StorageCheck =
  | { ok: true; data: StorageItemInput }
  | { ok: false; errors: Partial<Record<StorageFieldError, true>> };

/**
 * Checks the form. Every rule is applied, so the user sees all the mistakes at
 * once. The server checks again whatever the browser checked.
 */
export const validateStorageForm = (
  values: StorageFormValues
): StorageCheck => {
  const errors: Partial<Record<StorageFieldError, true>> = {};

  const location = STORAGE_LOCATIONS.find(item => item === values.location);
  if (!location) errors.location = true;

  const name = values.name;
  if (name === '' || name.length > MAX_STORAGE_NAME_LENGTH) errors.name = true;

  const quantity = readQuantity(values.quantity);
  if (quantity === undefined) errors.quantity = true;

  let unit: UnitKey | null = null;
  if (values.unit !== '') {
    const found = UNIT_KEYS.find(key => key === values.unit);
    if (found) unit = found;
    else errors.unit = true;
  }

  const expiresOn = values.expiresOn === '' ? null : values.expiresOn;
  if (expiresOn !== null && !isCalendarDate(expiresOn)) {
    errors.expiresOn = true;
  }

  let ingredientId: string | null = null;
  if (values.ingredientId !== '') {
    if (uuidSchema.safeParse(values.ingredientId).success) {
      ingredientId = values.ingredientId;
    } else errors.ingredientId = true;
  }

  if (Object.keys(errors).length > 0 || !location || quantity === undefined) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    data: { location, name, quantity, unit, expiresOn, ingredientId },
  };
};

/** Whether a string is a well-formed id (used for the id in the URL or form). */
export const isStorageId = (value: string): boolean =>
  uuidSchema.safeParse(value).success;
