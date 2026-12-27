'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useActionState, useEffect, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { Link } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import {
  EMPTY_RECIPE_FORM_STATE,
  type RecipeFormState,
} from '@/lib/recipes/recipe-form-state';
import {
  NUTRITION_FIELDS,
  type RecipeField,
  type RecipeFormValues,
} from '@/lib/recipes/recipe-input';
import { RecipeDietFields } from './RecipeDietFields';
import { RecipeEquipmentFields } from './RecipeEquipmentFields';
import { RecipeFormSection } from './RecipeFormSection';
import { RecipeImageField } from './RecipeImageField';
import { RecipeRowFields } from './RecipeRowFields';
import { RecipeTextField } from './RecipeTextField';

type RecipeFormProps = {
  /** The server action that saves the recipe (passed in so tests can fake it). */
  action: (
    previous: RecipeFormState,
    formData: FormData
  ) => Promise<RecipeFormState>;
  /** The recipe being edited, for the edit form. Leave out to add a recipe. */
  recipe?: {
    id: string;
    values: RecipeFormValues;
    /** The recipe's current photo, if it has one. */
    imagePublicId: string | null;
  };
};

/**
 * The form to add a recipe, or to edit one when `recipe` is given. The server
 * checks everything again.
 */
export const RecipeForm = (props: RecipeFormProps) => {
  const [session, setSession] = useState(0);

  // With `cacheComponents`, Next keeps a page you left hidden and shows it
  // again on the way back, state included, so an edit form would show the
  // values from before the last save. Effects are cleaned up when a page is
  // hidden; this starts a fresh form from the recipe's current values.
  useEffect(() => () => setSession(value => value + 1), []);

  // The fresh values can arrive after that reset (the page is refreshed on its
  // own schedule), and a form only reads its starting values once. So new
  // recipe data starts a fresh form too.
  const { recipe } = props;
  const dataKey = recipe
    ? JSON.stringify([recipe.id, recipe.imagePublicId, recipe.values])
    : '';

  return <RecipeFormSession key={`${session}:${dataKey}`} {...props} />;
};

const RecipeFormSession = ({ action, recipe }: RecipeFormProps) => {
  const [state, formAction, pending] = useActionState(action, {
    ...EMPTY_RECIPE_FORM_STATE,
    values: recipe?.values ?? EMPTY_RECIPE_FORM_STATE.values,
  });
  // Kept here, outside the fields that are rebuilt after every submit: a file
  // input cannot be filled in again, so the chosen photo would be lost.
  const [photo, setPhoto] = useState<File | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [preparingPhoto, setPreparingPhoto] = useState(false);

  const submit = (formData: FormData) => {
    // The small copy replaces whatever the file input holds.
    if (photo) formData.set('image', photo);
    else formData.delete('image');
    return formAction(formData);
  };

  return (
    <form
      action={submit}
      // The server validates and answers in the page language; the browser's
      // own messages would follow the browser language instead.
      noValidate
      className="mx-auto max-w-3xl px-4 py-10 sm:px-6"
    >
      {/* Remounted on every submit, so the fields are filled in again. */}
      <RecipeFormFields
        key={state.attempt}
        state={state}
        pending={pending}
        preparingPhoto={preparingPhoto}
        recipeId={recipe?.id}
        photoField={
          <RecipeImageField
            file={photo}
            onFileChange={setPhoto}
            currentPublicId={recipe?.imagePublicId ?? null}
            removeCurrent={removePhoto}
            onRemoveCurrentChange={setRemovePhoto}
            onBusyChange={setPreparingPhoto}
            recipeName={recipe?.values.name ?? ''}
          />
        }
      />
    </form>
  );
};

const RecipeFormFields = ({
  state,
  pending,
  preparingPhoto,
  recipeId,
  photoField,
}: {
  state: RecipeFormState;
  pending: boolean;
  /** A photo is being made smaller; saving waits for it. */
  preparingPhoto: boolean;
  recipeId?: string;
  photoField: ReactNode;
}) => {
  const t = useTranslations('Recipes.form');
  const tNames = useTranslations('Recipes.languageNames');
  const tDiets = useTranslations('Recipes.diets');
  const tEquipment = useTranslations('Equipment');
  const locale = useLocale();
  const { values, errors } = state;
  const isEdit = recipeId !== undefined;
  const saveLabel = t(isEdit ? 'saveChanges' : 'save');

  const errorText = (field: RecipeField) => {
    const error = errors[field];
    return error ? t(`errors.${error}`) : undefined;
  };

  const timeField = (
    field: 'prepMinutes' | 'cookMinutes' | 'servings',
    label: string
  ) => (
    <RecipeTextField
      name={field}
      label={label}
      type="number"
      min={field === 'servings' ? 1 : 0}
      step={1}
      defaultValue={values[field]}
      error={errorText(field)}
    />
  );

  // A folded section opens when it holds something, so an error is never
  // hidden and an edited recipe shows what it has.
  const nutritionUsed = NUTRITION_FIELDS.some(
    field => values[field].trim() !== '' || errors[field]
  );

  return (
    // Locked while saving: a failed save fills the form in again with the
    // submitted values, which would erase anything typed in the meantime. The
    // values were already read when the form was submitted.
    <fieldset disabled={pending} className="min-w-0 space-y-8">
      <input type="hidden" name="locale" value={locale} />

      <div>
        <h1 className="text-3xl font-bold">
          {isEdit ? t('editHeading') : t('heading')}
        </h1>
        <p className="mt-2 text-muted-foreground">
          {isEdit ? t('editIntro') : t('intro')}
        </p>
      </div>

      {state.formError && (
        <p
          role="alert"
          className="rounded-lg bg-destructive/10 p-3 text-destructive"
        >
          {t(`errors.${state.formError}`)}
        </p>
      )}

      <RecipeTextField
        name="name"
        label={t('name')}
        defaultValue={values.name}
        maxLength={200}
        required
        error={errorText('name')}
      />

      <RecipeTextField
        name="description"
        label={t('description')}
        hint={t('descriptionHint')}
        defaultValue={values.description}
        multiline
        error={errorText('description')}
      />

      {photoField}

      <div className="space-y-2">
        <Label htmlFor="language">{t('language')}</Label>
        <NativeSelect
          id="language"
          name="language"
          defaultValue={values.language || locale}
          aria-invalid={errors.language ? true : undefined}
        >
          {routing.locales.map(code => (
            <NativeSelectOption key={code} value={code}>
              {tNames(code)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        {errors.language && (
          <p role="alert" className="text-sm text-destructive">
            {errorText('language')}
          </p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <RecipeTextField
          name="category"
          label={t('category')}
          hint={t('categoryHint')}
          defaultValue={values.category}
          error={errorText('category')}
        />
        <RecipeTextField
          name="cuisine"
          label={t('cuisine')}
          hint={t('cuisineHint')}
          defaultValue={values.cuisine}
          error={errorText('cuisine')}
        />
      </div>

      <RecipeTextField
        name="keywords"
        label={t('keywords')}
        hint={t('keywordsHint')}
        defaultValue={values.keywords}
        error={errorText('keywords')}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        {timeField('prepMinutes', t('prepMinutes'))}
        {timeField('cookMinutes', t('cookMinutes'))}
        {timeField('servings', t('servings'))}
      </div>

      <RecipeRowFields
        name="ingredients"
        legend={t('ingredients')}
        hint={t('ingredientsHint')}
        initialRows={values.ingredients}
        rowLabel={number => t('ingredientLabel', { number })}
        removeLabel={number => t('removeIngredient', { number })}
        addLabel={t('addIngredient')}
        error={errorText('ingredients')}
      />

      <RecipeRowFields
        name="steps"
        legend={t('steps')}
        initialRows={values.steps}
        multiline
        rowLabel={number => t('stepLabel', { number })}
        removeLabel={number => t('removeStep', { number })}
        addLabel={t('addStep')}
        error={errorText('steps')}
      />

      <RecipeFormSection
        title={t('dietSection')}
        defaultOpen={values.diets.length > 0 || Boolean(errors.diets)}
      >
        <RecipeDietFields
          legend={t('dietLegend')}
          selected={values.diets}
          labelFor={diet => tDiets(diet)}
          error={errorText('diets')}
        />
      </RecipeFormSection>

      <RecipeFormSection
        title={t('equipmentSection')}
        defaultOpen={values.equipment.length > 0}
      >
        <RecipeEquipmentFields
          legend={t('equipmentLegend')}
          selected={values.equipment}
          labelFor={key => tEquipment(key)}
        />
      </RecipeFormSection>

      <RecipeFormSection
        title={t('nutritionSection')}
        defaultOpen={nutritionUsed}
      >
        <p className="text-sm text-muted-foreground">{t('nutritionHint')}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {NUTRITION_FIELDS.map(field => (
            <RecipeTextField
              key={field}
              name={field}
              label={t(`nutritionLabels.${field}`)}
              type="number"
              min={0}
              step="any"
              defaultValue={values[field]}
              error={errorText(field)}
            />
          ))}
        </div>
      </RecipeFormSection>

      <RecipeFormSection
        title={t('sourceSection')}
        defaultOpen={values.sourceUrl !== '' || Boolean(errors.sourceUrl)}
      >
        <RecipeTextField
          name="sourceUrl"
          label={t('sourceUrl')}
          hint={t('sourceUrlHint')}
          type="url"
          maxLength={2000}
          defaultValue={values.sourceUrl}
          error={errorText('sourceUrl')}
        />
      </RecipeFormSection>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending || preparingPhoto}>
          {pending ? t('saving') : saveLabel}
        </Button>
        <Button asChild variant="outline">
          <Link href={isEdit ? `/recipes/${recipeId}` : '/recipes'}>
            {t('cancel')}
          </Link>
        </Button>
      </div>
    </fieldset>
  );
};
