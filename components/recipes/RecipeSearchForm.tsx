import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { Link } from '@/i18n/navigation';
import {
  TIME_OPTIONS,
  hasSearchOrFilters,
  libraryHref,
  type RecipeFilters,
} from '@/lib/recipes/recipe-filters';
import { DIETS } from '@/lib/recipes/recipe-input';

type RecipeSearchFormProps = {
  filters: RecipeFilters;
  /** The cuisines the user's recipes use. */
  cuisines: string[];
};

/**
 * The search box and the time, diet and cuisine filters. It is a plain GET
 * form with no `action`, so it sends the user to the same page with the new
 * query (the page number starts again) and works without JavaScript. The
 * favorites tab is not a field here, so a hidden input keeps it on.
 */
export const RecipeSearchForm = ({
  filters,
  cuisines,
}: RecipeSearchFormProps) => {
  const t = useTranslations('Recipes.list');
  const tDiets = useTranslations('Recipes.diets');
  // A cuisine from the link stays selectable even when no recipe uses it, so
  // the form shows what the list is filtered by.
  const selectedCuisine =
    cuisines.find(
      cuisine => cuisine.toLowerCase() === filters.cuisine?.toLowerCase()
    ) ??
    filters.cuisine ??
    '';
  const cuisineOptions =
    selectedCuisine !== '' && !cuisines.includes(selectedCuisine)
      ? [selectedCuisine, ...cuisines]
      : cuisines;

  return (
    <form
      role="search"
      aria-label={t('searchLabel')}
      method="get"
      className="mt-6 flex flex-wrap items-end gap-3"
    >
      {filters.favoritesOnly && (
        <input type="hidden" name="favorites" value="1" />
      )}
      <div className="grid min-w-56 flex-1 gap-1.5">
        <Label htmlFor="recipe-search">{t('searchLabel')}</Label>
        <Input
          id="recipe-search"
          type="search"
          name="q"
          maxLength={100}
          placeholder={t('searchPlaceholder')}
          defaultValue={filters.terms.join(' ')}
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="recipe-time">{t('timeLabel')}</Label>
        <NativeSelect
          id="recipe-time"
          name="time"
          defaultValue={filters.maxMinutes ?? ''}
        >
          <NativeSelectOption value="">{t('timeAny')}</NativeSelectOption>
          {TIME_OPTIONS.map(minutes => (
            <NativeSelectOption key={minutes} value={minutes}>
              {t('timeUpTo', { count: minutes })}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="recipe-diet">{t('dietLabel')}</Label>
        <NativeSelect
          id="recipe-diet"
          name="diet"
          defaultValue={filters.diet ?? ''}
        >
          <NativeSelectOption value="">{t('dietAny')}</NativeSelectOption>
          {DIETS.map(diet => (
            <NativeSelectOption key={diet} value={diet}>
              {tDiets(diet)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="recipe-cuisine">{t('cuisineLabel')}</Label>
        <NativeSelect
          id="recipe-cuisine"
          name="cuisine"
          defaultValue={selectedCuisine}
        >
          <NativeSelectOption value="">{t('cuisineAny')}</NativeSelectOption>
          {cuisineOptions.map(cuisine => (
            <NativeSelectOption key={cuisine} value={cuisine}>
              {cuisine}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <Button type="submit">{t('searchButton')}</Button>
      {hasSearchOrFilters(filters) && (
        <Button asChild variant="ghost">
          <Link
            href={libraryHref({
              ...filters,
              terms: [],
              maxMinutes: null,
              diet: null,
              cuisine: null,
            })}
          >
            {t('clearFilters')}
          </Link>
        </Button>
      )}
    </form>
  );
};
