'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
import type { RecipeField } from '@/lib/recipes/recipe-input';
import { RecipeRowFields } from './RecipeRowFields';

type RecipeFormProps = {
  /** The server action that saves the recipe (passed in so tests can fake it). */
  action: (
    previous: RecipeFormState,
    formData: FormData
  ) => Promise<RecipeFormState>;
};

/** The "add a recipe" form. The server checks everything again. */
export const RecipeForm = ({ action }: RecipeFormProps) => {
  const [state, formAction, pending] = useActionState(
    action,
    EMPTY_RECIPE_FORM_STATE
  );

  return (
    <form
      action={formAction}
      // The server validates and answers in the page language; the browser's
      // own messages would follow the browser language instead.
      noValidate
      className="mx-auto max-w-3xl px-4 py-10 sm:px-6"
    >
      {/* Remounted on every submit, so the fields are filled in again. */}
      <RecipeFormFields key={state.attempt} state={state} pending={pending} />
    </form>
  );
};

const RecipeFormFields = ({
  state,
  pending,
}: {
  state: RecipeFormState;
  pending: boolean;
}) => {
  const t = useTranslations('Recipes.form');
  const tNames = useTranslations('Recipes.languageNames');
  const locale = useLocale();
  const { values, errors } = state;

  const errorText = (field: RecipeField) => {
    const error = errors[field];
    return error ? t(`errors.${error}`) : undefined;
  };

  const numberField = (
    field: 'prepMinutes' | 'cookMinutes' | 'servings',
    label: string
  ) => (
    <div className="space-y-2">
      <Label htmlFor={field}>{label}</Label>
      <Input
        id={field}
        name={field}
        type="number"
        inputMode="numeric"
        min={field === 'servings' ? 1 : 0}
        step={1}
        defaultValue={values[field]}
        aria-invalid={errors[field] ? true : undefined}
        aria-describedby={errors[field] ? `${field}-error` : undefined}
      />
      {errors[field] && (
        <p
          id={`${field}-error`}
          role="alert"
          className="text-sm text-destructive"
        >
          {errorText(field)}
        </p>
      )}
    </div>
  );

  return (
    // Locked while saving: a failed save fills the form in again with the
    // submitted values, which would erase anything typed in the meantime. The
    // values were already read when the form was submitted.
    <fieldset disabled={pending} className="min-w-0 space-y-8">
      <input type="hidden" name="locale" value={locale} />

      <div>
        <h1 className="text-3xl font-bold">{t('heading')}</h1>
        <p className="mt-2 text-muted-foreground">{t('intro')}</p>
      </div>

      {state.formError && (
        <p
          role="alert"
          className="rounded-lg bg-destructive/10 p-3 text-destructive"
        >
          {t(`errors.${state.formError}`)}
        </p>
      )}

      <div className="space-y-2">
        <Label htmlFor="name">{t('name')}</Label>
        <Input
          id="name"
          name="name"
          defaultValue={values.name}
          maxLength={200}
          aria-required="true"
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? 'name-error' : undefined}
        />
        {errors.name && (
          <p id="name-error" role="alert" className="text-sm text-destructive">
            {errorText('name')}
          </p>
        )}
      </div>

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

      <div className="grid gap-4 sm:grid-cols-3">
        {numberField('prepMinutes', t('prepMinutes'))}
        {numberField('cookMinutes', t('cookMinutes'))}
        {numberField('servings', t('servings'))}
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

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? t('saving') : t('save')}
        </Button>
        <Button asChild variant="outline">
          <Link href="/recipes">{t('cancel')}</Link>
        </Button>
      </div>
    </fieldset>
  );
};
