import type { RecipeFormErrors, RecipeFormValues } from './recipe-input';

/** What the form shows after a submit that did not save the recipe. */
export interface RecipeFormState {
  /** Field errors; a translated message is shown next to each field. */
  errors: RecipeFormErrors;
  /** A problem that belongs to the whole form rather than one field. */
  formError: 'saveFailed' | null;
  /** The submitted text, so the form can be filled in again. */
  values: RecipeFormValues;
  /** Changes on every submit, so the form can be remounted with the values. */
  attempt: number;
}

/** The form as first shown: empty, with no errors. */
export const EMPTY_RECIPE_FORM_STATE: RecipeFormState = {
  errors: {},
  formError: null,
  values: {
    name: '',
    language: '',
    ingredients: [],
    steps: [],
    prepMinutes: '',
    cookMinutes: '',
    servings: '',
  },
  attempt: 0,
};
