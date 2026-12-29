'use client';

import { hasLocale, useLocale, useTranslations } from 'next-intl';
import { useActionState, useEffect, useId, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { useRouter } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import type { PickerGroup } from '@/lib/kitchen/ingredient-picker';
import {
  ALLERGENS,
  COOKING_METHODS,
  NUMBER_LIMITS,
  PROFILE_DIETS,
  SKILL_LEVELS,
  SPICE_LEVELS,
  UNIT_SYSTEMS,
  type NumberField,
  type ProfileDiet,
} from '@/lib/profile/options';
import {
  EMPTY_PROFILE_FORM_STATE,
  type ChoiceField,
  type ChoiceListField,
  type ProfileField,
  type ProfileFormState,
  type ProfileFormValues,
} from '@/lib/profile/profile-values';
import { IngredientList } from './IngredientList';

const Section = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  <section className="space-y-4 rounded-xl border bg-card p-4">
    <h2 className="text-lg font-semibold">{title}</h2>
    {children}
  </section>
);

const ErrorText = ({ id, text }: { id: string; text?: string }) =>
  text ? (
    <p id={id} className="text-sm text-destructive">
      {text}
    </p>
  ) : null;

/** Several choices of which any number can be ticked. */
const Checkboxes = <K extends string>({
  name,
  legend,
  keys,
  labelOf,
  checked,
  error,
}: {
  name: ChoiceListField;
  legend: string;
  keys: readonly K[];
  labelOf: (key: K) => string;
  checked: string[];
  error?: string;
}) => {
  const id = useId();
  return (
    <fieldset aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <ul className="grid gap-2 sm:grid-cols-2">
        {keys.map(key => (
          <li key={key}>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name={name}
                value={key}
                defaultChecked={checked.includes(key)}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${id}-error` : undefined}
                className="size-4 accent-primary"
              />
              {labelOf(key)}
            </label>
          </li>
        ))}
      </ul>
      <ErrorText id={`${id}-error`} text={error} />
    </fieldset>
  );
};

/** One choice from a list, or none. */
const Choice = <K extends string>({
  name,
  label,
  keys,
  labelOf,
  value,
  error,
}: {
  name: ChoiceField | 'language';
  label: string;
  keys: readonly K[];
  /** Also given `''`, the label of choosing nothing. */
  labelOf: (key: K) => string;
  value: string;
  error?: string;
}) => {
  const id = useId();
  return (
    <div className="grid content-start gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <NativeSelect
        id={id}
        name={name}
        defaultValue={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="w-full"
      >
        {keys.map(key => (
          <NativeSelectOption key={key} value={key}>
            {labelOf(key)}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <ErrorText id={`${id}-error`} text={error} />
    </div>
  );
};

/** A text field; with `numeric`, for whole numbers. */
const Field = ({
  name,
  label,
  value,
  error,
  hint,
  numeric = false,
}: {
  name: NumberField | 'likedCuisines';
  label: string;
  value: string;
  error?: string;
  hint?: string;
  numeric?: boolean;
}) => {
  const id = useId();
  const described = [hint && `${id}-hint`, error && `${id}-error`]
    .filter(Boolean)
    .join(' ');
  return (
    <div className="grid content-start gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={name}
        defaultValue={value}
        inputMode={numeric ? 'numeric' : undefined}
        autoComplete="off"
        aria-invalid={error ? true : undefined}
        aria-describedby={described || undefined}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      <ErrorText id={`${id}-error`} text={error} />
    </div>
  );
};

/** The whole profile as one form with one "Save" button. */
export const ProfileForm = ({
  initial,
  groups,
  action,
}: {
  initial: ProfileFormValues;
  groups: PickerGroup[];
  action: (
    previous: ProfileFormState,
    formData: FormData
  ) => Promise<ProfileFormState>;
}) => {
  const t = useTranslations('Profile');
  const tDiets = useTranslations('Recipes.diets');
  const locale = useLocale();
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    action,
    EMPTY_PROFILE_FORM_STATE
  );
  const values = state.values ?? initial;

  // A saved change of language takes effect at once.
  useEffect(() => {
    const language = state.saved ? state.values?.language : undefined;
    if (hasLocale(routing.locales, language) && language !== locale) {
      router.replace('/profile', { locale: language });
    }
  }, [state, locale, router]);

  const errorOf = (field: ProfileField) => {
    const error = state.errors[field];
    if (!error) return undefined;
    if (error === 'invalid' && field in NUMBER_LIMITS) {
      return t('errors.range', NUMBER_LIMITS[field as NumberField]);
    }
    return t(`errors.${error}`);
  };
  const dietLabel = (key: ProfileDiet) =>
    key === 'PescatarianDiet' ||
    key === 'DairyFreeDiet' ||
    key === 'LowCarbDiet'
      ? t(`extraDiets.${key}`)
      : tDiets(key);
  const numberField = (name: NumberField) => (
    <Field
      name={name}
      label={t(`fields.${name}`)}
      value={values[name]}
      error={errorOf(name)}
      numeric
    />
  );
  const ingredientList = (
    name:
      'likedIngredientIds' | 'dislikedIngredientIds' | 'excludedIngredientIds'
  ) => (
    <IngredientList
      name={name}
      label={t(`fields.${name}`)}
      hint={t(`hints.${name}`)}
      error={errorOf(name)}
      initial={values[name]}
      groups={groups}
    />
  );

  return (
    <form action={formAction} noValidate className="space-y-6">
      <input type="hidden" name="locale" value={locale} />
      {/*
        Remounted after a submit, so the fields show what was sent. Locked
        while saving, or that remount would discard edits made meanwhile.
      */}
      <fieldset
        key={state.attempt}
        disabled={pending}
        className="min-w-0 space-y-6"
      >
        <Section title={t('sections.diet')}>
          <Checkboxes
            name="diets"
            legend={t('fields.diets')}
            keys={PROFILE_DIETS}
            labelOf={dietLabel}
            checked={values.diets}
            error={errorOf('diets')}
          />
          <Checkboxes
            name="allergies"
            legend={t('fields.allergies')}
            keys={ALLERGENS}
            labelOf={key => t(`allergens.${key}`)}
            checked={values.allergies}
            error={errorOf('allergies')}
          />
          {ingredientList('excludedIngredientIds')}
        </Section>

        <Section title={t('sections.taste')}>
          {ingredientList('likedIngredientIds')}
          {ingredientList('dislikedIngredientIds')}
          <Field
            name="likedCuisines"
            label={t('fields.likedCuisines')}
            hint={t('hints.likedCuisines')}
            value={values.likedCuisines}
            error={errorOf('likedCuisines')}
          />
          <Checkboxes
            name="preferredMethods"
            legend={t('fields.preferredMethods')}
            keys={COOKING_METHODS}
            labelOf={key => t(`methods.${key}`)}
            checked={values.preferredMethods}
            error={errorOf('preferredMethods')}
          />
          <Checkboxes
            name="avoidedMethods"
            legend={t('fields.avoidedMethods')}
            keys={COOKING_METHODS}
            labelOf={key => t(`methods.${key}`)}
            checked={values.avoidedMethods}
            error={errorOf('avoidedMethods')}
          />
          <Choice
            name="spiceLevel"
            label={t('fields.spiceLevel')}
            keys={['', ...SPICE_LEVELS] as const}
            labelOf={key =>
              key ? t(`spiceLevelOptions.${key}`) : t('noChoice')
            }
            value={values.spiceLevel}
            error={errorOf('spiceLevel')}
          />
        </Section>

        <Section title={t('sections.cooking')}>
          <div className="grid gap-4 sm:grid-cols-2">
            {numberField('maxPrepMinutes')}
            {numberField('maxTotalMinutes')}
            {numberField('householdSize')}
            {numberField('defaultServings')}
            <Choice
              name="skillLevel"
              label={t('fields.skillLevel')}
              keys={['', ...SKILL_LEVELS] as const}
              labelOf={key =>
                key ? t(`skillLevelOptions.${key}`) : t('noChoice')
              }
              value={values.skillLevel}
              error={errorOf('skillLevel')}
            />
          </div>
        </Section>

        <Section title={t('sections.nutrition')}>
          <div className="grid gap-4 sm:grid-cols-2">
            {numberField('calorieGoal')}
            {numberField('proteinGoalG')}
            {numberField('carbGoalG')}
            {numberField('fatGoalG')}
          </div>
        </Section>

        <Section title={t('sections.app')}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Choice
              name="unitSystem"
              label={t('fields.unitSystem')}
              keys={['', ...UNIT_SYSTEMS] as const}
              labelOf={key =>
                key ? t(`unitSystemOptions.${key}`) : t('noChoice')
              }
              value={values.unitSystem}
              error={errorOf('unitSystem')}
            />
            <Choice
              name="language"
              label={t('fields.language')}
              keys={['en', 'bg'] as const}
              labelOf={key => t(`languages.${key}`)}
              value={values.language}
              error={errorOf('language')}
            />
          </div>
        </Section>
      </fieldset>

      {Object.keys(state.errors).length > 0 && (
        <p role="alert" className="text-sm text-destructive">
          {t('errors.check')}
        </p>
      )}
      {state.saveFailed && (
        <p role="alert" className="text-sm text-destructive">
          {t('errors.saveFailed')}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {t('save')}
      </Button>
      {state.saved && !pending && (
        <p role="status" className="text-sm">
          {t('saved')}
        </p>
      )}
    </form>
  );
};
