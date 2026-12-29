import { Suspense } from 'react';
import { KitchenContent } from '@/components/kitchen/KitchenContent';
import { RecipePageSkeleton } from '@/components/recipes/RecipePageSkeleton';
import { getPageMetadata } from '@/lib/page-metadata';
import {
  addEquipmentAction,
  deleteStorageItemAction,
  lookupBarcodeAction,
  removeEquipmentAction,
  saveEquipmentAction,
  saveStorageItemAction,
} from './actions';

export const generateMetadata = () => getPageMetadata('kitchen');

export default function KitchenPage({
  searchParams,
}: {
  searchParams: Promise<{ place?: string }>;
}) {
  // The kitchen reads the signed-in user and the place in the URL, which are
  // only known at request time, so the Promise is awaited inside the boundary.
  return (
    <Suspense fallback={<RecipePageSkeleton />}>
      <KitchenContent
        searchParams={searchParams}
        saveAction={saveStorageItemAction}
        deleteAction={deleteStorageItemAction}
        lookupAction={lookupBarcodeAction}
        equipmentActions={{
          save: saveEquipmentAction,
          add: addEquipmentAction,
          remove: removeEquipmentAction,
        }}
      />
    </Suspense>
  );
}
