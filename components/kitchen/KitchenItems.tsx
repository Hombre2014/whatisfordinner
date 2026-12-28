'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useActionState, useCallback, useState } from 'react';
import { Button } from '@/components/ui/button';
import type { BarcodeLookupAction } from '@/lib/barcode/lookup-result';
import type { ExpiryState } from '@/lib/kitchen/expiry';
import type {
  DeleteItemState,
  StorageFormState,
} from '@/lib/kitchen/storage-form-state';
import type { StorageItemValues } from '@/lib/kitchen/storage-form-values';
import type { StorageLocation } from '@/lib/kitchen/storage-locations';
import type { PickerGroup } from '@/lib/kitchen/ingredient-picker';
import { getUnit, type UnitKey } from '@/lib/ingredients/units';
import { BarcodeScanner, type FoundBarcode } from './BarcodeScanner';
import { StorageItemForm } from './StorageItemForm';

/** A stored item with its expiry state, as the list shows it. */
export interface KitchenItemView extends StorageItemValues {
  expiry: ExpiryState;
}

type StorageFormAction = (
  previous: StorageFormState,
  formData: FormData
) => Promise<StorageFormState>;

type DeleteAction = (
  previous: DeleteItemState,
  formData: FormData
) => Promise<DeleteItemState>;

/** The "Remove" button of one item, with the reason when it did not work. */
const RemoveItemForm = ({
  id,
  action,
}: {
  id: string;
  action: DeleteAction;
}) => {
  const t = useTranslations('Kitchen');
  const locale = useLocale();
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="locale" value={locale} />
      <Button type="submit" variant="ghost" size="sm" disabled={pending}>
        {t('deleteItem')}
      </Button>
      {state?.ok === false && (
        <p role="alert" className="text-sm text-destructive">
          {t(`formError.${state.error}`)}
        </p>
      )}
    </form>
  );
};

/** Where the fields of a scanned item came from, or why they are empty. */
const BarcodeNotice = ({ result }: { result: FoundBarcode }) => {
  const t = useTranslations('Kitchen.barcode.notice');
  return (
    <p role="status" className="text-sm text-muted-foreground">
      {result.status === 'found'
        ? t.rich('found', {
            link: chunks => (
              <a
                href={`https://world.openfoodfacts.org/product/${result.barcode}`}
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                {chunks}
              </a>
            ),
          })
        : t(result.status, { barcode: result.barcode })}
    </p>
  );
};

/** The form values a lookup fills in. */
const initialValuesOf = (result: FoundBarcode) => {
  if (!('prefill' in result)) return undefined;
  const { name, quantity, unit, ingredientId } = result.prefill;
  return {
    name,
    quantity: quantity === null ? '' : String(quantity),
    unit: unit ?? '',
    ingredientId: ingredientId ?? '',
  };
};

/** The date in the user's language, for example "30 Dec 2026". */
const formatDate = (isoDate: string, locale: string): string =>
  new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${isoDate}T00:00:00Z`));

const amountText = (
  quantity: number | null,
  unit: UnitKey | null,
  locale: string
): string => {
  if (quantity === null) return '';
  const number = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 3,
  }).format(quantity);
  if (unit === null) return number;
  const definition = getUnit(unit);
  const spelling = (locale === 'bg' ? definition.bg : definition.en)[0] ?? unit;
  return `${number} ${spelling}`;
};

/**
 * The items of one place, with a form to add one and a form to change or
 * remove each. The server decides everything; this only shows the state.
 */
export const KitchenItems = ({
  location,
  items,
  groups,
  saveAction,
  deleteAction,
  lookupAction,
}: {
  location: StorageLocation;
  items: KitchenItemView[];
  groups: PickerGroup[];
  saveAction: StorageFormAction;
  deleteAction: DeleteAction;
  lookupAction: BarcodeLookupAction;
}) => {
  const t = useTranslations('Kitchen');
  const locale = useLocale();
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanned, setScanned] = useState<FoundBarcode | null>(null);
  const closeAdd = useCallback(() => {
    setAdding(false);
    setScanned(null);
  }, []);
  const showScan = useCallback((result: FoundBarcode) => {
    setScanning(false);
    setScanned(result);
    setAdding(true);
  }, []);
  const closeEdit = useCallback(() => setEditingId(null), []);

  return (
    <section aria-label={t(`places.${location}`)} className="space-y-4">
      {adding ? (
        <div className="space-y-2">
          {scanned && <BarcodeNotice result={scanned} />}
          <StorageItemForm
            action={saveAction}
            groups={groups}
            location={location}
            initial={scanned ? initialValuesOf(scanned) : undefined}
            barcode={scanned?.barcode}
            onDone={closeAdd}
          />
        </div>
      ) : scanning ? (
        <BarcodeScanner
          lookup={lookupAction}
          onResult={showScan}
          onCancel={() => setScanning(false)}
        />
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => setAdding(true)}>
            {t('addItem')}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setScanning(true)}
          >
            {t('barcode.scan')}
          </Button>
        </div>
      )}

      {items.length === 0 && !adding ? (
        <div className="rounded-xl border border-dashed p-6 text-center">
          <h2 className="font-semibold">{t('emptyTitle')}</h2>
          <p className="text-muted-foreground">{t('emptyText')}</p>
        </div>
      ) : (
        <ul className="divide-y rounded-xl border">
          {items.map(item => (
            <li key={item.id} className="space-y-3 p-4">
              {editingId === item.id ? (
                <StorageItemForm
                  action={saveAction}
                  groups={groups}
                  location={location}
                  item={item}
                  onDone={closeEdit}
                />
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <p className="font-semibold">{item.name}</p>
                    {item.quantity !== null && (
                      <p className="text-sm text-muted-foreground">
                        {amountText(item.quantity, item.unit, locale)}
                      </p>
                    )}
                    {item.expiresOn !== null && item.expiry !== 'none' && (
                      <p
                        className={
                          item.expiry === 'expired'
                            ? 'text-sm font-medium text-destructive'
                            : 'text-sm text-muted-foreground'
                        }
                      >
                        {t(`expiry.${item.expiry}`, {
                          date: formatDate(item.expiresOn, locale),
                        })}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setEditingId(item.id)}
                    >
                      {t('editItem')}
                    </Button>
                    <RemoveItemForm id={item.id} action={deleteAction} />
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
