import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { listUnlinkedLines } from '@/lib/kitchen/corrections';
import { ingredientLocaleOf } from '@/lib/kitchen/kitchen-query';
import { loadIngredientPicker } from '@/lib/kitchen/ingredient-picker';
import type { CorrectionState } from '@/lib/kitchen/correction-form-state';
import { requireCurrentUser } from '@/lib/users/require-user';
import { CorrectionForm } from './CorrectionForm';

/**
 * The recipe lines that the dictionary could not link, for the user to check.
 * Reads the session, so the page wraps it in `<Suspense>`.
 */
export const CorrectionsContent = async ({
  action,
}: {
  action: (
    previous: CorrectionState,
    formData: FormData
  ) => Promise<CorrectionState>;
}) => {
  const [user, locale, t] = await Promise.all([
    requireCurrentUser(),
    getLocale(),
    getTranslations('Kitchen'),
  ]);
  const uiLocale = ingredientLocaleOf(locale);
  const [lines, groups] = await Promise.all([
    listUnlinkedLines(user.id),
    loadIngredientPicker(uiLocale),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">{t('corrections.title')}</h1>
        <p className="text-muted-foreground">{t('corrections.description')}</p>
        <Link href="/kitchen" className="text-sm underline">
          {t('corrections.back')}
        </Link>
      </header>

      {lines.length === 0 ? (
        <p>{t('corrections.empty')}</p>
      ) : (
        <ul className="space-y-4">
          {lines.map(line => (
            <li key={`${line.recipeId}-${line.position}`}>
              <CorrectionForm line={line} groups={groups} action={action} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
