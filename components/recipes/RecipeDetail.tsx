import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { readRecipeDetails } from '@/lib/recipes/recipe-json-ld';
import type { RecipeWithIngredients } from '@/lib/recipes/recipe-store';

/** One recipe: its facts, the ingredient lines and the steps. */
export const RecipeDetail = ({
  recipe,
  ingredients,
}: RecipeWithIngredients) => {
  const t = useTranslations('Recipes.detail');
  const tList = useTranslations('Recipes.list');
  const tNames = useTranslations('Recipes.languageNames');
  const { steps, servings } = readRecipeDetails(recipe.data);

  const minutes = (value: number | null) =>
    value === null ? null : tList('minutes', { count: value });
  const facts = [
    { label: t('language'), value: tNames(recipe.language) },
    { label: t('prepTime'), value: minutes(recipe.prepMinutes) },
    { label: t('cookTime'), value: minutes(recipe.cookMinutes) },
    { label: t('totalTime'), value: minutes(recipe.totalMinutes) },
    { label: t('servings'), value: servings },
  ].filter(fact => fact.value !== null);

  return (
    <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Link
        href="/recipes"
        className="text-sm text-muted-foreground hover:underline"
      >
        {t('back')}
      </Link>
      <h1 className="mt-4 text-3xl font-bold">{recipe.name}</h1>

      <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3">
        {facts.map(fact => (
          <div key={fact.label}>
            <dt className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
              {fact.label}
            </dt>
            <dd>{fact.value}</dd>
          </div>
        ))}
      </dl>

      <section className="mt-10">
        <h2 className="text-xl font-bold">{t('ingredients')}</h2>
        <ul className="mt-3 list-disc space-y-1 pl-6">
          {ingredients.map((line, index) => (
            <li key={index}>{line}</li>
          ))}
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-bold">{t('steps')}</h2>
        <ol className="mt-3 list-decimal space-y-3 pl-6">
          {steps.map((step, index) => (
            <li key={index} className="whitespace-pre-line">
              {step}
            </li>
          ))}
        </ol>
      </section>
    </article>
  );
};
