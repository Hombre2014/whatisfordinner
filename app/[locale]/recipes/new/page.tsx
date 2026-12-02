import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { RecipeForm } from '@/components/recipes/RecipeForm';
import { createRecipeAction } from './actions';

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations('Recipes.form');
  return { title: t('metaTitle') };
};

export default function NewRecipePage() {
  return <RecipeForm action={createRecipeAction} />;
}
