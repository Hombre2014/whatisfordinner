'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useActionState, useId } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import {
  IDLE_CORRECTION_STATE,
  type CorrectionState,
} from '@/lib/kitchen/correction-form-state';
import type { PickerGroup } from '@/lib/kitchen/ingredient-picker';
import { IngredientOptions } from './IngredientOptions';

/** One recipe line the dictionary could not link. */
export interface CorrectionLineView {
  recipeId: string;
  recipeName: string;
  position: number;
  originalText: string;
  name: string;
}

/**
 * Links one recipe line to an ingredient. The server checks the owner and the
 * choice; "remember this spelling" also teaches the name to the shared
 * dictionary.
 */
export const CorrectionForm = ({
  line,
  groups,
  action,
}: {
  line: CorrectionLineView;
  groups: PickerGroup[];
  action: (
    previous: CorrectionState,
    formData: FormData
  ) => Promise<CorrectionState>;
}) => {
  const t = useTranslations('Kitchen.corrections');
  const locale = useLocale();
  const ids = useId();
  const [state, formAction, pending] = useActionState(
    action,
    IDLE_CORRECTION_STATE
  );

  return (
    <form
      action={formAction}
      className="space-y-3 rounded-xl border bg-card p-4"
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="recipeId" value={line.recipeId} />
      <input type="hidden" name="position" value={line.position} />
      <input type="hidden" name="originalText" value={line.originalText} />

      <p className="text-sm text-muted-foreground">
        {t('recipe', { recipe: line.recipeName })}
      </p>
      <p>
        <span className="text-sm text-muted-foreground">
          {t('asWritten')}:{' '}
        </span>
        <span className="font-medium">{line.originalText}</span>
      </p>

      <div className="grid gap-1.5">
        <Label htmlFor={`${ids}-ingredient`}>{t('pick')}</Label>
        <NativeSelect
          id={`${ids}-ingredient`}
          name="ingredientId"
          defaultValue=""
          required
          className="w-full"
        >
          <IngredientOptions groups={groups} blankLabel={t('pick')} />
        </NativeSelect>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="teach" defaultChecked className="size-4" />
        {t('teach')}
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {t('save')}
        </Button>
        {state.status !== 'idle' && (
          <p role="status" className="text-sm">
            {t(state.status)}
          </p>
        )}
      </div>
    </form>
  );
};
