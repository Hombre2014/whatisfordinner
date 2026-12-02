import { notFound } from 'next/navigation';
import { getRecipe } from '@/lib/recipes/recipe-store';
import { requireCurrentUser } from '@/lib/users/require-user';
import { RecipeDetail } from './RecipeDetail';

/**
 * Loads one of the signed-in user's recipes. A recipe that does not exist, or
 * belongs to someone else, is a 404 so its existence is not revealed.
 */
export const RecipeDetailContent = async ({
  params,
}: {
  params: Promise<{ id: string }>;
}) => {
  const { id } = await params;
  const user = await requireCurrentUser();
  const found = await getRecipe(user.id, id);
  if (!found) notFound();
  return <RecipeDetail {...found} />;
};
