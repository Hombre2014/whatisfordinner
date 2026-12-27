'use client';

import { useActionState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { useLocale, useTranslations } from 'next-intl';
import { EQUIPMENT_KEYS, type EquipmentKey } from '@/lib/equipment/catalog';
import {
  type CustomEquipment,
  type AddEquipmentState,
  type SaveEquipmentState,
  type RemoveEquipmentState,
  MAX_EQUIPMENT_NAME_LENGTH,
} from '@/lib/equipment/equipment-state';

type Action<State> = (previous: State, formData: FormData) => Promise<State>;

export type EquipmentActions = {
  save: Action<SaveEquipmentState>;
  add: Action<AddEquipmentState>;
  remove: Action<RemoveEquipmentState>;
};

/** One item the user named, with its "Remove" button. */
const CustomItem = ({
  item,
  action,
}: {
  item: CustomEquipment;
  action: Action<RemoveEquipmentState>;
}) => {
  const t = useTranslations('Kitchen.equipment');
  const locale = useLocale();
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 p-3">
      <span>{item.name}</span>
      <form action={formAction}>
        <input type="hidden" name="id" value={item.id} />
        <input type="hidden" name="locale" value={locale} />
        <Button
          size="sm"
          type="submit"
          variant="ghost"
          disabled={pending}
          aria-label={t('removeItem', { name: item.name })}
        >
          {t('remove')}
        </Button>
      </form>
      {state?.ok === false && (
        <p role="alert" className="w-full text-sm text-destructive">
          {t(`errors.${state.error}`)}
        </p>
      )}
    </li>
  );
};

/**
 * The equipment tab: the standard items as checkboxes, saved together, and the
 * user's own items below them.
 */
export const EquipmentList = ({
  keys,
  custom,
  actions,
}: {
  keys: EquipmentKey[];
  custom: CustomEquipment[];
  actions: EquipmentActions;
}) => {
  const locale = useLocale();
  const tNames = useTranslations('Equipment');
  const t = useTranslations('Kitchen.equipment');
  const [saved, saveAction, saving] = useActionState(actions.save, null);
  const [added, addAction, adding] = useActionState(actions.add, null);
  // React resets the form after every submit, also a failed one. The reset
  // restores the defaults, so a failed save makes the sent items the default.
  const ticked =
    saved?.ok === false && saved.error === 'saveFailed' ? saved.keys : keys;

  return (
    <section aria-label={t('label')} className="space-y-8">
      <form action={saveAction} className="space-y-4">
        <input type="hidden" name="locale" value={locale} />
        <fieldset>
          <legend className="font-semibold">{t('standard')}</legend>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {EQUIPMENT_KEYS.map(key => (
              <label key={key} className="flex items-center gap-2 text-sm">
                <input
                  value={key}
                  type="checkbox"
                  name="equipment"
                  defaultChecked={ticked.includes(key)}
                  className="size-4 accent-primary"
                />
                {tNames(key)}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={saving}>
            {t('save')}
          </Button>
          {saved?.ok && (
            <p role="status" className="text-sm">
              {t('saved')}
            </p>
          )}
          {saved?.ok === false && (
            <p role="alert" className="text-sm text-destructive">
              {t(`errors.${saved.error}`)}
            </p>
          )}
        </div>
      </form>

      <div className="space-y-3">
        <h2 className="font-semibold">{t('own')}</h2>
        {custom.length > 0 && (
          <ul className="divide-y rounded-xl border">
            {custom.map(item => (
              <CustomItem key={item.id} item={item} action={actions.remove} />
            ))}
          </ul>
        )}
        <form
          noValidate
          action={addAction}
          key={added?.attempt ?? 0}
          className="flex flex-wrap items-end gap-3"
        >
          <input type="hidden" name="locale" value={locale} />
          <div className="grid min-w-56 flex-1 gap-1.5">
            <Label htmlFor="equipment-name">{t('name')}</Label>
            <Input
              id="equipment-name"
              name="name"
              autoComplete="off"
              defaultValue={added?.name ?? ''}
              maxLength={MAX_EQUIPMENT_NAME_LENGTH}
              aria-invalid={added?.error ? true : undefined}
              aria-describedby={added?.error ? 'equipment-error' : undefined}
            />
          </div>
          <Button type="submit" variant="outline" disabled={adding}>
            {t('add')}
          </Button>
          {added?.error && (
            <p
              role="alert"
              id="equipment-error"
              className="w-full text-sm text-destructive"
            >
              {t(`errors.${added.error}`)}
            </p>
          )}
        </form>
      </div>
    </section>
  );
};
