import { Suspense } from 'react';
import { RecipeListContent } from '@/components/recipes/RecipeListContent';
import { RecipePageSkeleton } from '@/components/recipes/RecipePageSkeleton';
import { getPageMetadata } from '@/lib/page-metadata';

export const generateMetadata = () => getPageMetadata('recipes');

export default function RecipesPage() {
  // The list reads the signed-in user, which is only known at request time.
  return (
    <Suspense fallback={<RecipePageSkeleton />}>
      <RecipeListContent />
    </Suspense>
  );
}
