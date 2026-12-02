import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithIntl } from '@/__tests__/render-with-intl';
import type { RecipeRow } from '@/lib/db/schema';
import { buildRecipeJsonLd } from '@/lib/recipes/recipe-json-ld';
import { RecipeDetail } from './RecipeDetail';

const input = {
  name: 'Tomato soup',
  language: 'en' as const,
  ingredients: ['4 tomatoes', '1 onion'],
  steps: ['Chop everything.', 'Simmer for 20 minutes.'],
  prepMinutes: 10,
  cookMinutes: 20,
  servings: 4,
};

const recipe: RecipeRow = {
  id: 'a1',
  userId: 'user-1',
  data: buildRecipeJsonLd(input),
  name: input.name,
  language: 'en',
  prepMinutes: 10,
  cookMinutes: 20,
  totalMinutes: 30,
  createdAt: new Date(0),
  updatedAt: new Date(0),
};

describe('RecipeDetail', () => {
  it('shows the name, the facts, the ingredients and the steps', () => {
    renderWithIntl(
      <RecipeDetail recipe={recipe} ingredients={input.ingredients} />
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Tomato soup' })
    ).toBeInTheDocument();
    for (const [label, value] of [
      ['Language', 'English'],
      ['Prep', '10 min'],
      ['Cook', '20 min'],
      ['Total', '30 min'],
      ['Servings', '4'],
    ]) {
      expect(screen.getByText(label)).toBeInTheDocument();
      expect(screen.getByText(value)).toBeInTheDocument();
    }

    const lists = screen.getAllByRole('list');
    expect(
      within(lists[0])
        .getAllByRole('listitem')
        .map(item => item.textContent)
    ).toEqual(['4 tomatoes', '1 onion']);
    expect(
      within(lists[1])
        .getAllByRole('listitem')
        .map(item => item.textContent)
    ).toEqual(['Chop everything.', 'Simmer for 20 minutes.']);
  });

  it('links back to the list', () => {
    renderWithIntl(<RecipeDetail recipe={recipe} ingredients={['salt']} />);

    expect(
      screen.getByRole('link', { name: 'Back to recipes' })
    ).toHaveAttribute('href', '/en/recipes');
  });

  it('leaves out the facts that were not given', () => {
    renderWithIntl(
      <RecipeDetail
        recipe={{
          ...recipe,
          prepMinutes: null,
          cookMinutes: null,
          totalMinutes: null,
          data: buildRecipeJsonLd({
            ...input,
            prepMinutes: null,
            cookMinutes: null,
            servings: null,
          }),
        }}
        ingredients={input.ingredients}
      />
    );

    expect(screen.getByText('Language')).toBeInTheDocument();
    for (const label of ['Prep', 'Cook', 'Total', 'Servings']) {
      expect(screen.queryByText(label)).toBeNull();
    }
  });

  it('copes with stored data it cannot read', () => {
    renderWithIntl(
      <RecipeDetail
        recipe={{ ...recipe, data: null as unknown as RecipeRow['data'] }}
        ingredients={['salt']}
      />
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Tomato soup' })
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Steps' })).toBeInTheDocument();
    expect(screen.getByText('salt')).toBeInTheDocument();
  });

  it('shows the Bulgarian texts', () => {
    renderWithIntl(
      <RecipeDetail recipe={recipe} ingredients={input.ingredients} />,
      'bg'
    );

    expect(
      screen.getByRole('heading', { name: 'Съставки' })
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Стъпки' })).toBeInTheDocument();
    expect(screen.getByText('30 мин')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Назад към рецептите' })
    ).toHaveAttribute('href', '/bg/recipes');
  });
});
