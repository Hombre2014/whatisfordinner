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

export const EMPTY_STORAGE_FORM_STATE: StorageFormState = {
  attempt: 0,
  errors: {},
  formError: null,
  values: null,
  saved: false,
};
