'use client';

import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { IngredientOptions } from '@/components/kitchen/IngredientOptions';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import type { PickerGroup } from '@/lib/kitchen/ingredient-picker';
import {
  MAX_LIST_INGREDIENTS,
  type IngredientListField,
} from '@/lib/profile/options';

/**
 * A list of dictionary ingredients: picking one adds it, and each has its own
 * remove button. The ids travel in hidden fields.
 */
export const IngredientList = ({
  name,
  label,
  hint,
  error,
  initial,
  groups,
}: {
  name: IngredientListField;
  label: string;
  hint: string;
  error?: string;
  initial: string[];
  groups: PickerGroup[];
}) => {
  const t = useTranslations('Profile');
  const id = useId();
  const [ids, setIds] = useState(initial);
  const labels = new Map(
    groups.flatMap(group => group.items.map(item => [item.id, item.label]))
  );

  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <NativeSelect
        id={id}
        value=""
        disabled={ids.length >= MAX_LIST_INGREDIENTS}
        onChange={event => {
          const picked = event.target.value;
          if (picked && !ids.includes(picked)) setIds([...ids, picked]);
        }}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-hint ${id}-error` : `${id}-hint`}
        className="w-full max-w-sm"
      >
        <IngredientOptions groups={groups} blankLabel={t('addIngredient')} />
      </NativeSelect>
      <p id={`${id}-hint`} className="text-sm text-muted-foreground">
        {hint}
      </p>
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
      {ids.length > 0 && (
        <ul aria-label={label} className="flex flex-wrap gap-2">
          {ids.map(item => (
            <li
              key={item}
              className="flex items-center gap-1 rounded-full border py-1 pr-1 pl-3 text-sm"
            >
              <input type="hidden" name={name} value={item} />
              {labels.get(item)}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={t('removeIngredient', {
                  name: labels.get(item) ?? '',
                })}
                onClick={() => setIds(ids.filter(other => other !== item))}
              >
                ×
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
