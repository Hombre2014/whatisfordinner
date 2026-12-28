'use client';

import { useLocale, useTranslations } from 'next-intl';
import {
  useActionState,
  useEffect,
  useId,
  useRef,
  type ChangeEvent,
} from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import {
  EMPTY_STORAGE_FORM_STATE,
  type StorageFormState,
} from '@/lib/kitchen/storage-form-state';
import {
  formValuesOf,
  type StorageItemValues,
} from '@/lib/kitchen/storage-form-values';
import type { StorageFormValues } from '@/lib/kitchen/storage-input';
import type { StorageLocation } from '@/lib/kitchen/storage-locations';
import type { PickerGroup } from '@/lib/kitchen/ingredient-picker';
import { UNIT_KEYS, getUnit, type UnitKey } from '@/lib/ingredients/units';
import { IngredientOptions } from './IngredientOptions';

type StorageFormAction = (
  previous: StorageFormState,
  formData: FormData
) => Promise<StorageFormState>;

/** The label of a unit in the user's language: its first spelling. */
const unitLabel = (key: UnitKey, locale: string): string => {
  const definition = getUnit(key);
  const spellings = locale === 'bg' ? definition.bg : definition.en;
  return spellings[0] ?? key;
};

/**
 * Adds an item to a place, or changes one (when `item` is given). After a
 * successful save `onDone` runs, which closes the form. On a mistake the
 * typed values come back and each wrong field says what to change.
 */
export const StorageItemForm = ({
  action,
  groups,
  location,
  item,
  initial,
  barcode,
  onDone,
}: {
  action: StorageFormAction;
  groups: PickerGroup[];
  location: StorageLocation;
  item?: StorageItemValues;
  /** Values to start a new item with, from a scanned barcode. */
  initial?: Partial<StorageFormValues>;
  /** The scanned barcode, so that what is saved is remembered for it. */
  barcode?: string;
  onDone: () => void;
}) => {
  const t = useTranslations('Kitchen');
  const locale = useLocale();
  const ids = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const [state, formAction, pending] = useActionState(
    action,
    EMPTY_STORAGE_FORM_STATE
  );

  useEffect(() => {
    if (state.saved) onDone();
  }, [state.saved, state.attempt, onDone]);

  // The form is remounted after every submit, so the fields show what was
  // typed (or the stored item) without a controlled value for each.
  const values = state.values ?? {
    ...formValuesOf(item ?? null, location),
    ...initial,
  };
  const errorFor = (field: keyof typeof state.errors) =>
    state.errors[field] ? t(`errors.${field}`) : null;

  // Picking an ingredient fills in an empty name; the user can still change it.
  const pickIngredient = (event: ChangeEvent<HTMLSelectElement>) => {
    const picked = groups
      .flatMap(group => group.items)
      .find(entry => entry.id === event.target.value);
    const nameField = nameRef.current;
    if (picked && nameField && nameField.value.trim() === '') {
      nameField.value = picked.label;
    }
  };

  const nameError = errorFor('name');
  const quantityError = errorFor('quantity');
  const unitError = errorFor('unit');
  const dateError = errorFor('expiresOn');
  const pickError = errorFor('ingredientId');
  const locationError = errorFor('location');

  return (
    <form
      key={state.attempt}
      action={formAction}
      noValidate
      className="grid gap-4 rounded-xl border bg-card p-4 sm:grid-cols-2"
    >
      <h2 className="text-lg font-semibold sm:col-span-2">
        {item ? t('form.headingEdit') : t('form.heading')}
      </h2>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="location" value={values.location} />
      {item && <input type="hidden" name="id" value={item.id} />}
      {barcode && <input type="hidden" name="barcode" value={barcode} />}
      {locationError && (
        <p role="alert" className="text-sm text-destructive sm:col-span-2">
          {locationError}
        </p>
      )}

      <div className="grid gap-1.5 sm:col-span-2">
        <Label htmlFor={`${ids}-name`}>{t('form.name')}</Label>
        <Input
          ref={nameRef}
          id={`${ids}-name`}
          name="name"
          defaultValue={values.name}
          maxLength={100}
          autoComplete="off"
          aria-invalid={nameError ? true : undefined}
          aria-describedby={nameError ? `${ids}-name-error` : undefined}
        />
        {nameError && (
          <p id={`${ids}-name-error`} className="text-sm text-destructive">
            {nameError}
          </p>
        )}
      </div>

      <div className="grid gap-1.5 sm:col-span-2">
        <Label htmlFor={`${ids}-ingredient`}>{t('form.pickIngredient')}</Label>
        <NativeSelect
          id={`${ids}-ingredient`}
          name="ingredientId"
          defaultValue={values.ingredientId}
          onChange={pickIngredient}
          aria-invalid={pickError ? true : undefined}
          aria-describedby={
            pickError
              ? `${ids}-pick-hint ${ids}-ingredient-error`
              : `${ids}-pick-hint`
          }
          className="w-full"
        >
          <IngredientOptions
            groups={groups}
            blankLabel={t('form.pickIngredient')}
          />
        </NativeSelect>
        <p id={`${ids}-pick-hint`} className="text-sm text-muted-foreground">
          {t('form.pickHint')}
        </p>
        {pickError && (
          <p
            id={`${ids}-ingredient-error`}
            className="text-sm text-destructive"
          >
            {pickError}
          </p>
        )}
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor={`${ids}-quantity`}>{t('form.quantity')}</Label>
        <Input
          id={`${ids}-quantity`}
          name="quantity"
          inputMode="decimal"
          defaultValue={values.quantity}
          aria-invalid={quantityError ? true : undefined}
          aria-describedby={quantityError ? `${ids}-quantity-error` : undefined}
        />
        {quantityError && (
          <p id={`${ids}-quantity-error`} className="text-sm text-destructive">
            {quantityError}
          </p>
        )}
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor={`${ids}-unit`}>{t('form.unit')}</Label>
        <NativeSelect
          id={`${ids}-unit`}
          name="unit"
          defaultValue={values.unit}
          aria-invalid={unitError ? true : undefined}
          aria-describedby={unitError ? `${ids}-unit-error` : undefined}
          className="w-full"
        >
          <NativeSelectOption value="">{t('form.noUnit')}</NativeSelectOption>
          {UNIT_KEYS.map(key => (
            <NativeSelectOption key={key} value={key}>
              {unitLabel(key, locale)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        {unitError && (
          <p id={`${ids}-unit-error`} className="text-sm text-destructive">
            {unitError}
          </p>
        )}
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor={`${ids}-expires`}>{t('form.expiresOn')}</Label>
        <Input
          id={`${ids}-expires`}
          name="expiresOn"
          type="date"
          defaultValue={values.expiresOn}
          aria-invalid={dateError ? true : undefined}
          aria-describedby={dateError ? `${ids}-expires-error` : undefined}
        />
        {dateError && (
          <p id={`${ids}-expires-error`} className="text-sm text-destructive">
            {dateError}
          </p>
        )}
      </div>

      {state.formError && (
        <p role="alert" className="text-sm text-destructive sm:col-span-2">
          {t(`formError.${state.formError}`)}
        </p>
      )}

      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {t('form.save')}
        </Button>
        <Button type="button" variant="outline" onClick={onDone}>
          {t('form.cancel')}
        </Button>
      </div>
    </form>
  );
};
