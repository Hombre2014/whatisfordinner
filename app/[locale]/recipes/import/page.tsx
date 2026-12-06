import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { RecipeImportForm } from '@/components/recipes/RecipeImportForm';
import { importRecipeAction } from './actions';

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations('Recipes.import');
  return { title: t('metaTitle') };
};

export default function ImportRecipePage() {
  return <RecipeImportForm action={importRecipeAction} />;
}
