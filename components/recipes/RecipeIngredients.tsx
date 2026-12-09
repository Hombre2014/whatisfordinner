'use client';

import { createTranslator, useTranslations } from 'next-intl';
import { useState } from 'react';
import { MinusIcon, PlusIcon } from 'lucide-react';
import type { AppLocale } from '@/i18n/routing';
import { Button } from '@/components/ui/button';
import {
  MAX_SCALED_SERVINGS,
  MIN_SERVINGS,
  hasLeadingAmount,
  scaleIngredientLine,
} from '@/lib/recipes/scale-ingredient';

type RecipeIngredientsProps = {
  /** The ingredient lines, each with a stable React key. */
  items: { key: string; text: string }[];
  /** The servings the recipe was written for, or `null` when unknown. */
  baseServings: number | null;
  /** The language the recipe is written in: numbers and the count follow it. */
  contentLocale: AppLocale;
  /** The servings message in that language (see `getServingsMessage`). */
  servingsMessage: string;
};

/**
 * The ingredient list. When the recipe says how many servings it makes, the
 * reader can change that number and the amounts at the start of each line
 * follow. The change only lives in this component: nothing is saved, and the
 * stored recipe is never touched.
 */
export const RecipeIngredients = ({
  items,
  baseServings,
  contentLocale,
  servingsMessage,
}: RecipeIngredientsProps) => {
  const t = useTranslations('Recipes.detail');
  const tContent = createTranslator({
    locale: contentLocale,
    messages: { servingsCount: servingsMessage },
  });
  const [chosen, setChosen] = useState<number | null>(null);

  const servings = chosen ?? baseServings;
  const factor =
    baseServings !== null && servings !== null ? servings / baseServings : 1;
  const isScaled = factor !== 1;
  // Lines like "salt to taste" cannot be scaled; the reader should know.
  const hasUnscaledLines =
    isScaled && items.some(item => !hasLeadingAmount(item.text));

  const change = (by: number) =>
    setChosen(
      Math.min(
        MAX_SCALED_SERVINGS,
        Math.max(MIN_SERVINGS, (servings ?? MIN_SERVINGS) + by)
      )
    );

  return (
    <>
      {baseServings !== null && servings !== null && (
        <div
          role="group"
          aria-label={t('servingsControl')}
          className="mt-3 flex flex-wrap items-center gap-3"
        >
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={t('fewerServings')}
            disabled={servings <= MIN_SERVINGS}
            onClick={() => change(-1)}
          >
            <MinusIcon aria-hidden="true" />
          </Button>
          {/* Announced politely, so a screen reader hears the new number. */}
          <output
            aria-live="polite"
            lang={contentLocale}
            className="min-w-24 text-center"
          >
            {tContent('servingsCount', { count: servings })}
          </output>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={t('moreServings')}
            disabled={servings >= MAX_SCALED_SERVINGS}
            onClick={() => change(1)}
          >
            <PlusIcon aria-hidden="true" />
          </Button>
          {isScaled && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => setChosen(null)}
            >
              {t('resetServings', { count: baseServings })}
            </Button>
          )}
        </div>
      )}
      <ul lang={contentLocale} className="mt-3 list-disc space-y-1 pl-6">
        {items.map(({ key, text }) => (
          <li key={key}>{scaleIngredientLine(text, factor, contentLocale)}</li>
        ))}
      </ul>
      {hasUnscaledLines && (
        <p className="mt-2 text-sm text-muted-foreground">{t('scaleHint')}</p>
      )}
    </>
  );
};
