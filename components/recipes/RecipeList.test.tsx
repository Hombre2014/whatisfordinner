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

const renderList = (
  props: Partial<Parameters<typeof RecipeList>[0]> = {},
  locale?: 'en' | 'bg'
) =>
  renderWithIntl(
    <RecipeList recipes={recipes} page={1} hasNextPage={false} {...props} />,
    locale
  );

describe('RecipeList', () => {
  it('shows the heading and a link to add a recipe', () => {
    renderList();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Recipes' })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add recipe' })).toHaveAttribute(
      'href',
      '/en/recipes/new'
    );
  });

  it('lists each recipe as a link with its language and time', () => {
    renderList();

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
    renderList({ recipes: [] });

    expect(screen.getByText('No recipes yet')).toBeInTheDocument();
    expect(screen.queryByRole('list')).toBeNull();
    expect(
      screen.getByRole('link', { name: 'Add recipe' })
    ).toBeInTheDocument();
  });

  describe('pagination', () => {
    it('shows no page links when everything fits on one page', () => {
      renderList();

      expect(screen.queryByRole('navigation')).toBeNull();
    });

    it('links to the next page from the first page', () => {
      renderList({ hasNextPage: true });

      const nav = screen.getByRole('navigation', { name: 'Recipe pages' });
      expect(within(nav).getByText('Page 1')).toBeInTheDocument();
      expect(within(nav).getByRole('link', { name: 'Next' })).toHaveAttribute(
        'href',
        '/en/recipes?page=2'
      );
      expect(within(nav).queryByRole('link', { name: 'Previous' })).toBeNull();
    });

    it('links both ways from a middle page', () => {
      renderList({ page: 3, hasNextPage: true });

      expect(screen.getByText('Page 3')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Previous' })).toHaveAttribute(
        'href',
        '/en/recipes?page=2'
      );
      expect(screen.getByRole('link', { name: 'Next' })).toHaveAttribute(
        'href',
        '/en/recipes?page=4'
      );
    });

    it('links back to the plain list from the second page', () => {
      renderList({ page: 2 });

      expect(screen.getByRole('link', { name: 'Previous' })).toHaveAttribute(
        'href',
        '/en/recipes'
      );
      expect(screen.queryByRole('link', { name: 'Next' })).toBeNull();
    });

    it('explains an empty page past the end and links back', () => {
      renderList({ recipes: [], page: 5 });

      expect(
        screen.getByText('There are no recipes on this page.')
      ).toBeInTheDocument();
      expect(screen.queryByText('No recipes yet')).toBeNull();
      expect(screen.getByRole('link', { name: 'Previous' })).toHaveAttribute(
        'href',
        '/en/recipes?page=4'
      );
    });

    it('shows the Bulgarian texts and links', () => {
      renderList({ page: 2, hasNextPage: true }, 'bg');

      expect(
        screen.getByRole('navigation', { name: 'Страници с рецепти' })
      ).toBeInTheDocument();
      expect(screen.getByText('Страница 2')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Назад' })).toHaveAttribute(
        'href',
        '/bg/recipes'
      );
      expect(screen.getByRole('link', { name: 'Напред' })).toHaveAttribute(
        'href',
        '/bg/recipes?page=3'
      );
    });
  });

  it('shows the Bulgarian texts and links', () => {
    renderList({}, 'bg');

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
