import { notFound } from 'next/navigation';
import { getRecipe } from '@/lib/recipes/recipe-store';
import { requireCurrentUser } from '@/lib/users/require-user';
import { RecipeDetail } from './RecipeDetail';

/**
 * Loads one of the signed-in user's recipes. A recipe that does not exist, or
 * belongs to someone else, shows the same not-found page, so its existence is
 * not revealed. The lookup needs the session, so it runs after the response
 * has started streaming (Cache Components) and the HTTP status stays 200;
 * Next.js adds `noindex` to that page.
 */
export const RecipeDetailContent = async ({
  params,
  favoriteAction,
  deleteAction,
}: {
  params: Promise<{ id: string }>;
  favoriteAction: (formData: FormData) => void | Promise<void>;
  deleteAction: (formData: FormData) => void | Promise<void>;
}) => {
  const { id } = await params;
  const user = await requireCurrentUser();
  const found = await getRecipe(user.id, id);
  if (!found) notFound();
  return (
    <RecipeDetail
      {...found}
      favoriteAction={favoriteAction}
      deleteAction={deleteAction}
    />
  );
};
