import { Suspense } from 'react';
import { ProfileContent } from '@/components/profile/ProfileContent';
import { RecipePageSkeleton } from '@/components/recipes/RecipePageSkeleton';
import { getPageMetadata } from '@/lib/page-metadata';
import { saveProfileAction } from './actions';

export const generateMetadata = () => getPageMetadata('profile');

export default function ProfilePage() {
  // The profile reads the signed-in user, known only at request time.
  return (
    <Suspense fallback={<RecipePageSkeleton />}>
      <ProfileContent saveAction={saveProfileAction} />
    </Suspense>
  );
}
