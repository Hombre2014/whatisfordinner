import { Link } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { canShowPhotos } from '@/lib/images/cloudinary-url';
import { RecipeImage } from './RecipeImage';
import { FavoriteButton } from './FavoriteButton';
import { DeleteRecipeButton } from './DeleteRecipeButton';
import { RecipeIngredients } from './RecipeIngredients';
import { readRecipeDetails } from '@/lib/recipes/recipe-json-ld';
import { parseServings } from '@/lib/recipes/scale-ingredient';
import {
  createRecipeTranslator,
  getServingsMessage,
} from '@/lib/recipes/recipe-translator';
import type { RecipeWithIngredients } from '@/lib/recipes/recipe-store';
import {
  NUTRITION_FIELDS,
  type NutritionField,
} from '@/lib/recipes/recipe-input';

type RecipeDetailProps = RecipeWithIngredients & {
  /** Server actions, passed in so tests can fake them. */
  favoriteAction: (formData: FormData) => void | Promise<void>;
  deleteAction: (formData: FormData) => void | Promise<void>;
};

/** The unit message for each nutrition fact. */
const NUTRITION_UNITS = {
  calories: 'kilocalories',
  protein: 'grams',
  carbohydrates: 'grams',
  fat: 'grams',
  saturatedFat: 'grams',
  fiber: 'grams',
  sugar: 'grams',
  sodium: 'milligrams',
} as const satisfies Record<NutritionField, string>;

/** The site name of a link, for its text. The link was validated as a URL. */
const siteName = (url: string) => new URL(url).hostname.replace(/^www\./, '');

/**
 * Pairs each line with a stable React key: the text plus how many identical
 * lines came before it. The lines have no ids, may repeat, and are read-only,
 * so this stays the same when the list is re-rendered.
 */
const withKeys = (lines: string[]) => {
  const seen = new Map<string, number>();
  return lines.map(text => {
    const count = seen.get(text) ?? 0;
    seen.set(text, count + 1);
    return { key: `${text}#${count}`, text };
  });
};

/** One recipe: its facts, the ingredient lines, the steps and the extras. */
export const RecipeDetail = ({
  recipe,
  ingredients,
  favoriteAction,
  deleteAction,
}: RecipeDetailProps) => {
  const t = useTranslations('Recipes.detail');
  // The words after a number belong to the recipe, so they follow its language.
  const tContent = createRecipeTranslator(recipe.language);
  const tNames = useTranslations('Recipes.languageNames');
  const tDiets = useTranslations('Recipes.diets');
  const tEquipment = useTranslations('Equipment');
  const {
    steps,
    servings,
    description,
    category,
    cuisine,
    keywords,
    diets,
    equipment,
    nutrition,
    sourceUrl,
  } = readRecipeDetails(recipe.data);

  const minutes = (value: number | null) =>
    value === null ? null : tContent('list.minutes', { count: value });
  // The language name is page chrome; every other value is the recipe's own.
  const facts = [
    { label: t('language'), value: tNames(recipe.language), lang: undefined },
    { label: t('category'), value: category, lang: recipe.language },
    { label: t('cuisine'), value: cuisine, lang: recipe.language },
    {
      label: t('prepTime'),
      value: minutes(recipe.prepMinutes),
      lang: recipe.language,
    },
    {
      label: t('cookTime'),
      value: minutes(recipe.cookMinutes),
      lang: recipe.language,
    },
    {
      label: t('totalTime'),
      value: minutes(recipe.totalMinutes),
      lang: recipe.language,
    },
    { label: t('servings'), value: servings, lang: recipe.language },
  ].filter(fact => fact.value !== null);

  const nutritionFacts = NUTRITION_FIELDS.flatMap(field => {
    const value = nutrition[field];
    return value === null
      ? []
      : [
          {
            field,
            label: t(`nutrition.${field}`),
            value: tContent(`detail.${NUTRITION_UNITS[field]}`, { value }),
          },
        ];
  });

  return (
    <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Link
        href="/recipes"
        className="text-sm text-muted-foreground hover:underline"
      >
        {t('back')}
      </Link>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <h1 lang={recipe.language} className="text-3xl font-bold">
          {recipe.name}
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <FavoriteButton
            action={favoriteAction}
            recipeId={recipe.id}
            recipeName={recipe.name}
            isFavorite={recipe.isFavorite}
            showText
          />
          <Button asChild variant="outline">
            <Link href={`/recipes/${recipe.id}/edit`}>{t('edit')}</Link>
          </Button>
          <DeleteRecipeButton
            action={deleteAction}
            recipeId={recipe.id}
            recipeName={recipe.name}
          />
        </div>
      </div>
      {recipe.imagePublicId && canShowPhotos() && (
        <div className="relative mt-6 aspect-4/3 max-w-2xl overflow-hidden rounded-xl bg-muted">
          <RecipeImage
            publicId={recipe.imagePublicId}
            alt={recipe.name}
            sizes="(min-width: 768px) 768px, 100vw"
            priority
          />
        </div>
      )}
      {description && (
        <p
          lang={recipe.language}
          className="mt-3 whitespace-pre-line text-muted-foreground"
        >
          {description}
        </p>
      )}

      <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3">
        {facts.map(fact => (
          <div key={fact.label}>
            <dt className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
              {fact.label}
            </dt>
            <dd lang={fact.lang}>{fact.value}</dd>
          </div>
        ))}
      </dl>

      {diets.length > 0 && (
        <section aria-labelledby="diets-heading" className="mt-6">
          <h2
            id="diets-heading"
            className="text-xs font-bold tracking-wide text-muted-foreground uppercase"
          >
            {t('dietHeading')}
          </h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {diets.map(diet => (
              <li
                key={diet}
                className="rounded-full bg-secondary px-3 py-1 text-sm text-secondary-foreground"
              >
                {tDiets(diet)}
              </li>
            ))}
          </ul>
        </section>
      )}

      {equipment.length > 0 && (
        <section aria-labelledby="equipment-heading" className="mt-4">
          <h2
            id="equipment-heading"
            className="text-xs font-bold tracking-wide text-muted-foreground uppercase"
          >
            {t('equipmentHeading')}
          </h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {equipment.map(key => (
              <li key={key} className="rounded-full border px-3 py-1 text-sm">
                {tEquipment(key)}
              </li>
            ))}
          </ul>
        </section>
      )}

      {keywords.length > 0 && (
        <section aria-labelledby="keywords-heading" className="mt-4">
          <h2
            id="keywords-heading"
            className="text-xs font-bold tracking-wide text-muted-foreground uppercase"
          >
            {t('keywords')}
          </h2>
          <ul lang={recipe.language} className="mt-2 flex flex-wrap gap-2">
            {keywords.map(keyword => (
              <li
                key={keyword}
                className="rounded-full border px-3 py-1 text-sm"
              >
                {keyword}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-10">
        <h2 className="text-xl font-bold">{t('ingredients')}</h2>
        <RecipeIngredients
          items={withKeys(ingredients)}
          baseServings={parseServings(servings)}
          contentLocale={recipe.language}
          servingsMessage={getServingsMessage(recipe.language)}
        />
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-bold">{t('steps')}</h2>
        <ol lang={recipe.language} className="mt-3 list-decimal space-y-3 pl-6">
          {withKeys(steps).map(({ key, text }) => (
            <li key={key} className="whitespace-pre-line">
              {text}
            </li>
          ))}
        </ol>
      </section>

      {nutritionFacts.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-bold">{t('nutritionHeading')}</h2>
          <dl className="mt-3 grid grid-cols-2 gap-x-8 gap-y-2 sm:grid-cols-4">
            {nutritionFacts.map(fact => (
              <div key={fact.field}>
                <dt className="text-sm text-muted-foreground">{fact.label}</dt>
                <dd lang={recipe.language} className="font-medium">
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {sourceUrl && (
        <p className="mt-10 text-sm">
          <span className="font-bold">{t('source')}: </span>
          {/* An outside site, so a plain link; the URL is a validated web link. */}
          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            {t('sourceLink', { site: siteName(sourceUrl) })}
          </a>
        </p>
      )}
    </article>
  );
};
