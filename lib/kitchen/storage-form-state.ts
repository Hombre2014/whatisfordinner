import type { StorageFieldError, StorageFormValues } from './storage-input';

/** What the item form shows after a submit. Client-safe: no database code. */
export interface StorageFormState {
  /** Changes on every submit, so the form can be remounted with its values. */
  attempt: number;
  errors: Partial<Record<StorageFieldError, true>>;
  /** A problem that belongs to the whole form rather than one field. */
  formError: 'saveFailed' | 'notFound' | null;
  values: StorageFormValues | null;
  /** True once the item was saved; the list then shows it. */
  saved: boolean;
}

/** The outcome of removing an item; `null` before the first try. */
export type DeleteItemState =
  { ok: true } | { ok: false; error: 'notFound' | 'deleteFailed' } | null;

export const EMPTY_STORAGE_FORM_STATE: StorageFormState = {
  attempt: 0,
  errors: {},
  formError: null,
  values: null,
  saved: false,
};
