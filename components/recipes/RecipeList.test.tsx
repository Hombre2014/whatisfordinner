import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithIntl } from '@/__tests__/render-with-intl';
import type { RecipeSummary } from '@/lib/recipes/recipe-store';
import { RecipeList } from './RecipeList';

const recipes: RecipeSummary[] = [
  {
    id: 'a1',
    name: 'Tomato soup',
    language: 'en',
    totalMinutes: 30,
    createdAt: new Date(0),
  },
  {
    id: 'b2',
    name: 'Баница',
    language: 'bg',
    totalMinutes: null,
    createdAt: new Date(0),
  },
];

describe('RecipeList', () => {
  it('shows the heading and a link to add a recipe', () => {
    renderWithIntl(<RecipeList recipes={recipes} />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Recipes' })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add recipe' })).toHaveAttribute(
      'href',
      '/en/recipes/new'
    );
  });

  it('lists each recipe as a link with its language and time', () => {
    renderWithIntl(<RecipeList recipes={recipes} />);

    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(
      within(items[0]).getByRole('link', { name: 'Tomato soup' })
    ).toHaveAttribute('href', '/en/recipes/a1');
    expect(within(items[0]).getByText('English · 30 min')).toBeInTheDocument();
    expect(
      within(items[1]).getByRole('link', { name: 'Баница' })
    ).toHaveAttribute('href', '/en/recipes/b2');
    // No time was given for the second recipe, so none is shown.
    expect(within(items[1]).getByText('Български')).toBeInTheDocument();
  });

  it('invites the user to add a first recipe when there are none', () => {
    renderWithIntl(<RecipeList recipes={[]} />);

    expect(screen.getByText('No recipes yet')).toBeInTheDocument();
    expect(screen.queryByRole('list')).toBeNull();
    expect(
      screen.getByRole('link', { name: 'Add recipe' })
    ).toBeInTheDocument();
  });

  it('shows the Bulgarian texts and links', () => {
    renderWithIntl(<RecipeList recipes={recipes} />, 'bg');

    expect(
      screen.getByRole('link', { name: 'Добави рецепта' })
    ).toHaveAttribute('href', '/bg/recipes/new');
    expect(screen.getByText('English · 30 мин')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Баница' })).toHaveAttribute(
      'href',
      '/bg/recipes/b2'
    );
  });
});
