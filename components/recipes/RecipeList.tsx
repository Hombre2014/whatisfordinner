import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Link } from '@/i18n/navigation';
import type { RecipeSummary } from '@/lib/recipes/recipe-store';

type RecipeListProps = {
  recipes: RecipeSummary[];
  /** The page being shown, starting at 1. */
  page: number;
  hasNextPage: boolean;
};

/** The link to a page of the library; the first page needs no query. */
const pageHref = (page: number) =>
  page === 1 ? '/recipes' : `/recipes?page=${page}`;

/**
 * One page of the user's recipes as cards, with links to the neighboring
 * pages, or a short invitation when there are no recipes at all.
 */
export const RecipeList = ({ recipes, page, hasNextPage }: RecipeListProps) => {
  const tPage = useTranslations('Pages.recipes');
  const t = useTranslations('Recipes.list');
  const tNames = useTranslations('Recipes.languageNames');
  const isLibraryEmpty = recipes.length === 0 && page === 1;
  const isPastTheEnd = recipes.length === 0 && page > 1;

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

      {isLibraryEmpty && (
        <div className="mt-10 rounded-xl border border-dashed p-10 text-center">
          <p className="text-lg font-semibold">{t('emptyTitle')}</p>
          <p className="mt-2 text-muted-foreground">{t('emptyText')}</p>
        </div>
      )}
      {/* A page past the end: an old link, or recipes that were removed. */}
      {isPastTheEnd && (
        <p className="mt-10 text-muted-foreground">{t('emptyPage')}</p>
      )}
      {recipes.length > 0 && (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {recipes.map(recipe => (
            <li key={recipe.id}>
              <Card className="relative h-full transition-colors hover:bg-muted/50">
                <CardHeader>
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
              <Link href={pageHref(page - 1)} rel="prev">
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
              <Link href={pageHref(page + 1)} rel="next">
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
