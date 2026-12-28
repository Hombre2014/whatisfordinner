import { getLocale, getTranslations } from 'next-intl/server';
import type { BarcodeLookupAction } from '@/lib/barcode/lookup-result';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';
import { countUnlinkedLines } from '@/lib/kitchen/corrections';
import { todayIsoDate } from '@/lib/kitchen/expiry';
import { loadIngredientPicker } from '@/lib/kitchen/ingredient-picker';
import type {
  DeleteItemState,
  StorageFormState,
} from '@/lib/kitchen/storage-form-state';
import {
  KITCHEN_TABS,
  ingredientLocaleOf,
  tabOf,
} from '@/lib/kitchen/kitchen-query';
import { listUserEquipment } from '@/lib/equipment/user-equipment';
import { listStorageItems } from '@/lib/kitchen/storage-store';
import { toStorageItemView } from '@/lib/kitchen/storage-view';
import { requireCurrentUser } from '@/lib/users/require-user';
import { EquipmentList, type EquipmentActions } from './EquipmentList';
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
  lookupAction,
  equipmentActions,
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
  lookupAction: BarcodeLookupAction;
  equipmentActions: EquipmentActions;
}) => {
  const [user, query, locale, t, tPage] = await Promise.all([
    requireCurrentUser(),
    searchParams,
    getLocale(),
    getTranslations('Kitchen'),
    getTranslations('Pages'),
  ]);
  const tab = tabOf(query.place);
  const uiLocale = ingredientLocaleOf(locale);
  const today = todayIsoDate();

  const toCheck = await countUnlinkedLines(user.id);
  // Only what the open tab shows is loaded.
  let content;
  if (tab === 'equipment') {
    const equipment = await listUserEquipment(user.id);
    content = <EquipmentList {...equipment} actions={equipmentActions} />;
  } else {
    const [rows, groups] = await Promise.all([
      listStorageItems(user.id, tab),
      loadIngredientPicker(uiLocale),
    ]);
    content = (
      <KitchenItems
        key={tab}
        location={tab}
        items={rows.map(row => toStorageItemView(row, today))}
        groups={groups}
        saveAction={saveAction}
        deleteAction={deleteAction}
        lookupAction={lookupAction}
      />
    );
  }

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
          {KITCHEN_TABS.map(item => {
            const active = item === tab;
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

      {content}
    </div>
  );
};
