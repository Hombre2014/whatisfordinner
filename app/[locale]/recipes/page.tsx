import { Suspense } from 'react';
import { RecipeListContent } from '@/components/recipes/RecipeListContent';
import { RecipePageSkeleton } from '@/components/recipes/RecipePageSkeleton';
import { getPageMetadata } from '@/lib/page-metadata';

export const generateMetadata = () => getPageMetadata('recipes');

export default function RecipesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  // The list reads the signed-in user and the `page` query, which are only
  // known at request time, so the Promise is awaited inside the boundary.
  return (
    <Suspense fallback={<RecipePageSkeleton />}>
      <RecipeListContent searchParams={searchParams} />
    </Suspense>
  );
}
