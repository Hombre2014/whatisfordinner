import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';
import { countUnlinkedLines } from '@/lib/kitchen/corrections';
import { todayIsoDate } from '@/lib/kitchen/expiry';
import { loadIngredientPicker } from '@/lib/kitchen/ingredient-picker';
import type {
  DeleteItemState,
  StorageFormState,
} from '@/lib/kitchen/storage-form-state';
import { ingredientLocaleOf, placeOf } from '@/lib/kitchen/kitchen-query';
import { STORAGE_LOCATIONS } from '@/lib/kitchen/storage-locations';
import { listStorageItems } from '@/lib/kitchen/storage-store';
import { toStorageItemView } from '@/lib/kitchen/storage-view';
import { requireCurrentUser } from '@/lib/users/require-user';
import { KitchenItems } from './KitchenItems';

/**
 * The signed-in user's kitchen: one place at a time (fridge, pantry or
 * freezer), with a link to the correction screen when recipe lines are
 * waiting for a check. It reads the session and the URL, so the page wraps it
 * in `<Suspense>`.
 */
export const KitchenContent = async ({
  searchParams,
  saveAction,
  deleteAction,
}: {
  searchParams: Promise<{ place?: string }>;
  saveAction: (
    previous: StorageFormState,
    formData: FormData
  ) => Promise<StorageFormState>;
  deleteAction: (
    previous: DeleteItemState,
    formData: FormData
  ) => Promise<DeleteItemState>;
}) => {
  const [user, query, locale, t, tPage] = await Promise.all([
    requireCurrentUser(),
    searchParams,
    getLocale(),
    getTranslations('Kitchen'),
    getTranslations('Pages'),
  ]);
  const place = placeOf(query.place);
  const uiLocale = ingredientLocaleOf(locale);
  const today = todayIsoDate();

  const [rows, groups, toCheck] = await Promise.all([
    listStorageItems(user.id, place),
    loadIngredientPicker(uiLocale),
    countUnlinkedLines(user.id),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-3xl font-bold">{tPage('kitchen.heading')}</h1>
        {toCheck > 0 && (
          <Link href="/kitchen/corrections" className="text-sm underline">
            {t('corrections.link', { count: toCheck })}
          </Link>
        )}
      </header>

      <nav aria-label={t('tabsLabel')}>
        <ul className="flex flex-wrap gap-2">
          {STORAGE_LOCATIONS.map(item => {
            const active = item === place;
            return (
              <li key={item}>
                <Link
                  href={`/kitchen?place=${item}`}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'inline-flex h-8 items-center rounded-lg border px-3 text-sm',
                    active
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'hover:bg-muted'
                  )}
                >
                  {t(`places.${item}`)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <KitchenItems
        key={place}
        location={place}
        items={rows.map(row => toStorageItemView(row, today))}
        groups={groups}
        saveAction={saveAction}
        deleteAction={deleteAction}
      />
    </div>
  );
};
