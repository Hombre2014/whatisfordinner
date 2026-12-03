import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Link } from '@/i18n/navigation';
import type { RecipeSummary } from '@/lib/recipes/recipe-store';
import { FavoriteButton } from './FavoriteButton';

type RecipeListProps = {
  recipes: RecipeSummary[];
  /** The page being shown, starting at 1. */
  page: number;
  hasNextPage: boolean;
  /** Only the favorites are shown. */
  favoritesOnly: boolean;
  /** The server action that saves the favorite mark (passed in for tests). */
  favoriteAction: (formData: FormData) => void | Promise<void>;
};

/**
 * The link to a page of the library. The first page needs no `page`, and the
 * filter stays on while the user moves between pages.
 */
const libraryHref = (page: number, favoritesOnly: boolean) => {
  const query = [
    favoritesOnly ? 'favorites=1' : null,
    page > 1 ? `page=${page}` : null,
  ].filter(Boolean);
  return query.length > 0 ? `/recipes?${query.join('&')}` : '/recipes';
};

/**
 * One page of the user's recipes as cards, with the favorites filter and links
 * to the neighboring pages, or a short invitation when there is nothing to
 * show.
 */
export const RecipeList = ({
  recipes,
  page,
  hasNextPage,
  favoritesOnly,
  favoriteAction,
}: RecipeListProps) => {
  const tPage = useTranslations('Pages.recipes');
  const t = useTranslations('Recipes.list');
  const tNames = useTranslations('Recipes.languageNames');
  const isEmpty = recipes.length === 0;
  const isLibraryEmpty = isEmpty && page === 1 && !favoritesOnly;
  const isFavoritesEmpty = isEmpty && page === 1 && favoritesOnly;
  const isPastTheEnd = isEmpty && page > 1;

  const filters = [
    { label: t('filterAll'), favorites: false },
    { label: t('filterFavorites'), favorites: true },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{tPage('heading')}</h1>
          <p className="mt-2 text-muted-foreground">{tPage('description')}</p>
        </div>
        <Button asChild>
          <Link href="/recipes/new">{t('addRecipe')}</Link>
        </Button>
      </div>

      <nav aria-label={t('filterLabel')} className="mt-6 flex gap-2">
        {filters.map(filter => {
          const active = filter.favorites === favoritesOnly;
          return (
            <Button
              key={filter.label}
              asChild
              variant={active ? 'secondary' : 'ghost'}
            >
              <Link
                href={libraryHref(1, filter.favorites)}
                aria-current={active ? 'page' : undefined}
              >
                {filter.label}
              </Link>
            </Button>
          );
        })}
      </nav>

      {isLibraryEmpty && (
        <div className="mt-10 rounded-xl border border-dashed p-10 text-center">
          <p className="text-lg font-semibold">{t('emptyTitle')}</p>
          <p className="mt-2 text-muted-foreground">{t('emptyText')}</p>
        </div>
      )}
      {isFavoritesEmpty && (
        <div className="mt-10 rounded-xl border border-dashed p-10 text-center">
          <p className="text-lg font-semibold">{t('emptyFavoritesTitle')}</p>
          <p className="mt-2 text-muted-foreground">
            {t('emptyFavoritesText')}
          </p>
        </div>
      )}
      {/* A page past the end: an old link, or recipes that were removed. */}
      {isPastTheEnd && (
        <p className="mt-10 text-muted-foreground">{t('emptyPage')}</p>
      )}
      {!isEmpty && (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {recipes.map(recipe => (
            <li key={recipe.id}>
              <Card className="relative h-full transition-colors hover:bg-muted/50">
                <CardHeader className="pr-12">
                  <CardTitle className="text-base">
                    {/* The ::after layer makes the whole card the link. */}
                    <Link
                      href={`/recipes/${recipe.id}`}
                      className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
                    >
                      {recipe.name}
                    </Link>
                  </CardTitle>
                  <p className="text-sm text-muted-foreground">
                    {tNames(recipe.language)}
                    {recipe.totalMinutes !== null &&
                      ` · ${t('minutes', { count: recipe.totalMinutes })}`}
                  </p>
                </CardHeader>
                {/* Above the card-wide link layer, so the heart can be pressed. */}
                <FavoriteButton
                  action={favoriteAction}
                  recipeId={recipe.id}
                  recipeName={recipe.name}
                  isFavorite={recipe.isFavorite}
                  className="absolute top-2 right-2 z-10"
                />
              </Card>
            </li>
          ))}
        </ul>
      )}

      {(page > 1 || hasNextPage) && (
        <nav
          aria-label={t('paginationLabel')}
          className="mt-8 flex items-center justify-between gap-4"
        >
          {page > 1 ? (
            <Button asChild variant="outline">
              <Link href={libraryHref(page - 1, favoritesOnly)} rel="prev">
                {t('previous')}
              </Link>
            </Button>
          ) : (
            <span />
          )}
          <span className="text-sm text-muted-foreground">
            {t('page', { page })}
          </span>
          {hasNextPage ? (
            <Button asChild variant="outline">
              <Link href={libraryHref(page + 1, favoritesOnly)} rel="next">
                {t('next')}
              </Link>
            </Button>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
};
