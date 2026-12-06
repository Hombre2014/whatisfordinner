import { useTranslations } from 'next-intl';
import { ImageIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Link } from '@/i18n/navigation';
import {
  hasSearchOrFilters,
  libraryHref,
  type RecipeFilters,
} from '@/lib/recipes/recipe-filters';
import type { RecipeSummary } from '@/lib/recipes/recipe-store';
import { FavoriteButton } from './FavoriteButton';
import { canShowPhotos } from '@/lib/images/cloudinary-url';
import { RecipeImage } from './RecipeImage';
import { RecipeSearchForm } from './RecipeSearchForm';

type RecipeListProps = {
  recipes: RecipeSummary[];
  /** The page being shown, starting at 1. */
  page: number;
  hasNextPage: boolean;
  /** The search and the filters the list is showing. */
  filters: RecipeFilters;
  /** The cuisines the user's recipes use, for the cuisine filter. */
  cuisines: string[];
  /** The server action that saves the favorite mark (passed in for tests). */
  favoriteAction: (formData: FormData) => void | Promise<void>;
};

/**
 * One page of the user's recipes as cards, with the search, the filters and
 * links to the neighboring pages, or a short invitation when there is nothing
 * to show.
 */
export const RecipeList = ({
  recipes,
  page,
  hasNextPage,
  filters,
  cuisines,
  favoriteAction,
}: RecipeListProps) => {
  const tPage = useTranslations('Pages.recipes');
  const t = useTranslations('Recipes.list');
  const tNames = useTranslations('Recipes.languageNames');
  const isEmpty = recipes.length === 0;
  const { favoritesOnly } = filters;
  const isFiltered = hasSearchOrFilters(filters);
  const isFirstPageEmpty = isEmpty && page === 1;
  // A search or a filter that finds nothing is not an empty library.
  const isNoMatch = isFirstPageEmpty && isFiltered;
  const isLibraryEmpty = isFirstPageEmpty && !isFiltered && !favoritesOnly;
  const isFavoritesEmpty = isFirstPageEmpty && !isFiltered && favoritesOnly;
  const isPastTheEnd = isEmpty && page > 1;

  const tabs = [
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
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/recipes/import">{t('importRecipe')}</Link>
          </Button>
          <Button asChild>
            <Link href="/recipes/new">{t('addRecipe')}</Link>
          </Button>
        </div>
      </div>

      <nav aria-label={t('filterLabel')} className="mt-6 flex gap-2">
        {tabs.map(filter => {
          const active = filter.favorites === favoritesOnly;
          return (
            <Button
              key={filter.label}
              asChild
              variant={active ? 'secondary' : 'ghost'}
            >
              <Link
                href={libraryHref({
                  ...filters,
                  favoritesOnly: filter.favorites,
                })}
                aria-current={active ? 'page' : undefined}
              >
                {filter.label}
              </Link>
            </Button>
          );
        })}
      </nav>

      {/* The fields are uncontrolled, so a new key (the applied filters) makes
          the form start again after a link such as "Clear" instead of keeping
          what the user typed but never sent. */}
      <RecipeSearchForm
        key={libraryHref(filters)}
        filters={filters}
        cuisines={cuisines}
      />

      {isLibraryEmpty && (
        <div className="mt-10 rounded-xl border border-dashed p-10 text-center">
          <p className="text-lg font-semibold">{t('emptyTitle')}</p>
          <p className="mt-2 text-muted-foreground">{t('emptyText')}</p>
        </div>
      )}
      {isNoMatch && (
        <div className="mt-10 rounded-xl border border-dashed p-10 text-center">
          <p className="text-lg font-semibold">{t('noMatchTitle')}</p>
          <p className="mt-2 text-muted-foreground">{t('noMatchText')}</p>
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
                {/* Pulled up over the card's top padding to reach its edge. */}
                <div className="relative -mt-(--card-spacing) aspect-4/3 w-full bg-muted">
                  {recipe.imagePublicId && canShowPhotos() ? (
                    <RecipeImage
                      publicId={recipe.imagePublicId}
                      alt=""
                      sizes="(min-width: 1024px) 320px, (min-width: 640px) 45vw, 100vw"
                    />
                  ) : (
                    <ImageIcon
                      aria-hidden="true"
                      className="absolute top-1/2 left-1/2 size-8 -translate-x-1/2 -translate-y-1/2 text-muted-foreground/50"
                    />
                  )}
                </div>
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
              <Link href={libraryHref(filters, page - 1)} rel="prev">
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
              <Link href={libraryHref(filters, page + 1)} rel="next">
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
