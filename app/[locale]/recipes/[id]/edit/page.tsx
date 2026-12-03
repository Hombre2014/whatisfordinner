import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { RecipeEditContent } from '@/components/recipes/RecipeEditContent';
import { RecipePageSkeleton } from '@/components/recipes/RecipePageSkeleton';
import { updateRecipeAction } from './actions';

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations('Recipes.form');
  return { title: t('editMetaTitle') };
};

export default function EditRecipePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // The recipe is loaded for the signed-in user, which is only known at
  // request time, so the Promise is awaited inside the boundary.
  return (
    <Suspense fallback={<RecipePageSkeleton />}>
      <RecipeEditContent params={params} action={updateRecipeAction} />
    </Suspense>
  );
}
