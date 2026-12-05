import {
  EMPTY_RECIPE_FORM_VALUES,
  type RecipeFormErrors,
  type RecipeFormValues,
} from './recipe-input';

/** Why a photo was not saved with the recipe. */
export type PhotoError =
  'imageInvalid' | 'imageTooLarge' | 'imageUnavailable' | 'imageUploadFailed';

/** What the form shows after a submit that did not save the recipe. */
export interface RecipeFormState {
  /** Field errors; a translated message is shown next to each field. */
  errors: RecipeFormErrors;
  /** A problem that belongs to the whole form rather than one field. */
  formError: 'saveFailed' | PhotoError | null;
  /** The submitted text, so the form can be filled in again. */
  values: RecipeFormValues;
  /** Changes on every submit, so the form can be remounted with the values. */
  attempt: number;
}

/** The form as first shown: empty, with no errors. */
export const EMPTY_RECIPE_FORM_STATE: RecipeFormState = {
  errors: {},
  formError: null,
  values: EMPTY_RECIPE_FORM_VALUES,
  attempt: 0,
};
