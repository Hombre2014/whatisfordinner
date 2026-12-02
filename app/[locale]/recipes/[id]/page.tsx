import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { RecipeDetailContent } from '@/components/recipes/RecipeDetailContent';
import { RecipePageSkeleton } from '@/components/recipes/RecipePageSkeleton';
import { deleteRecipeAction, setFavoriteAction } from '../actions';

// The title is generic: reading the recipe name would need the signed-in user
// here too, and the page itself already loads it.
export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations('Recipes.detail');
  return { title: t('metaTitle') };
};

export default function RecipePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<RecipePageSkeleton />}>
      <RecipeDetailContent
        params={params}
        favoriteAction={setFavoriteAction}
        deleteAction={deleteRecipeAction}
      />
    </Suspense>
  );
}
