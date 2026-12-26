import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { CorrectionsContent } from '@/components/kitchen/CorrectionsContent';
import { RecipePageSkeleton } from '@/components/recipes/RecipePageSkeleton';
import { correctLineAction } from '../actions';

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations('Kitchen');
  return { title: t('corrections.title') };
};

export default function CorrectionsPage() {
  return (
    <Suspense fallback={<RecipePageSkeleton />}>
      <CorrectionsContent action={correctLineAction} />
    </Suspense>
  );
}
