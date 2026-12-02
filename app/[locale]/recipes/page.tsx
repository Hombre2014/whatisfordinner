import { Suspense } from 'react';
import { RecipeListContent } from '@/components/recipes/RecipeListContent';
import { RecipePageSkeleton } from '@/components/recipes/RecipePageSkeleton';
import { getPageMetadata } from '@/lib/page-metadata';
import { setFavoriteAction } from './actions';

export const generateMetadata = () => getPageMetadata('recipes');

export default function RecipesPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string | string[];
    favorites?: string | string[];
  }>;
}) {
  // The list reads the signed-in user and the query (`page`, `favorites`),
  // which are only known at request time, so the Promise is awaited inside
  // the boundary.
  return (
    <Suspense fallback={<RecipePageSkeleton />}>
      <RecipeListContent
        searchParams={searchParams}
        favoriteAction={setFavoriteAction}
      />
    </Suspense>
  );
}
