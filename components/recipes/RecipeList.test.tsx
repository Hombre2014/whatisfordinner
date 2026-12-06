import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/__tests__/render-with-intl';
import type { RecipeSummary } from '@/lib/recipes/recipe-store';
import en from '@/messages/en.json';
import { NO_FILTERS } from '@/lib/recipes/recipe-filters';
import { RecipeList } from './RecipeList';

const recipes: RecipeSummary[] = [
  {
    id: 'a1',
    name: 'Tomato soup',
    language: 'en',
    totalMinutes: 30,
    isFavorite: false,
    imagePublicId: null,
    createdAt: new Date(0),
  },
  {
    id: 'b2',
    name: 'Баница',
    language: 'bg',
    totalMinutes: null,
    isFavorite: true,
    imagePublicId: null,
    createdAt: new Date(0),
  },
];

const renderList = (
  props: Partial<Parameters<typeof RecipeList>[0]> = {},
  locale?: 'en' | 'bg'
) =>
  renderWithIntl(
    <RecipeList
      recipes={recipes}
      page={1}
      hasNextPage={false}
      filters={NO_FILTERS}
      cuisines={[]}
      favoriteAction={vi.fn()}
      {...props}
    />,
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

  it('has a link to add a recipe from a web page', () => {
    renderList();

    expect(
      screen.getByRole('link', { name: 'Add from a link' })
    ).toHaveAttribute('href', '/en/recipes/import');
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

  describe('favorites', () => {
    it('shows a heart on each card, pressed for the favorites', () => {
      renderList();

      expect(
        screen.getByRole('button', { name: 'Favorite: Tomato soup' })
      ).toHaveAttribute('aria-pressed', 'false');
      expect(
        screen.getByRole('button', { name: 'Favorite: Баница' })
      ).toHaveAttribute('aria-pressed', 'true');
    });

    it('sends the new state of the recipe that was pressed', async () => {
      const user = userEvent.setup();
      const favoriteAction = vi.fn();
      renderList({ favoriteAction });

      await user.click(
        screen.getByRole('button', { name: 'Favorite: Tomato soup' })
      );
      await waitFor(() => expect(favoriteAction).toHaveBeenCalledTimes(1));
      const added = favoriteAction.mock.calls[0][0] as FormData;
      expect(added.get('recipeId')).toBe('a1');
      expect(added.get('favorite')).toBe('true');

      await user.click(
        screen.getByRole('button', { name: 'Favorite: Баница' })
      );
      await waitFor(() => expect(favoriteAction).toHaveBeenCalledTimes(2));
      const removed = favoriteAction.mock.calls[1][0] as FormData;
      expect(removed.get('recipeId')).toBe('b2');
      expect(removed.get('favorite')).toBe('false');
    });

    it('offers all recipes and the favorites, marking the one shown', () => {
      renderList();

      const nav = screen.getByRole('navigation', { name: 'Filter recipes' });
      const all = within(nav).getByRole('link', { name: 'All recipes' });
      const favorites = within(nav).getByRole('link', { name: 'Favorites' });
      expect(all).toHaveAttribute('href', '/en/recipes');
      expect(all).toHaveAttribute('aria-current', 'page');
      expect(favorites).toHaveAttribute('href', '/en/recipes?favorites=1');
      expect(favorites).not.toHaveAttribute('aria-current');
    });

    it('marks the favorites filter when it is on', () => {
      renderList({
        filters: { ...NO_FILTERS, favoritesOnly: true },
        recipes: [recipes[1]],
      });

      const nav = screen.getByRole('navigation', { name: 'Filter recipes' });
      expect(
        within(nav).getByRole('link', { name: 'Favorites' })
      ).toHaveAttribute('aria-current', 'page');
      expect(
        within(nav).getByRole('link', { name: 'All recipes' })
      ).not.toHaveAttribute('aria-current');
      expect(screen.getAllByRole('listitem')).toHaveLength(1);
    });

    it('keeps the filter while moving between pages', () => {
      renderList({
        filters: { ...NO_FILTERS, favoritesOnly: true },
        page: 2,
        hasNextPage: true,
      });

      expect(screen.getByRole('link', { name: 'Previous' })).toHaveAttribute(
        'href',
        '/en/recipes?favorites=1'
      );
      expect(screen.getByRole('link', { name: 'Next' })).toHaveAttribute(
        'href',
        '/en/recipes?favorites=1&page=3'
      );
      // The filter links start again from the first page.
      expect(screen.getByRole('link', { name: 'All recipes' })).toHaveAttribute(
        'href',
        '/en/recipes'
      );
    });

    it('explains an empty favorites list instead of the empty library', () => {
      renderList({
        filters: { ...NO_FILTERS, favoritesOnly: true },
        recipes: [],
      });

      expect(screen.getByText('No favorites yet')).toBeInTheDocument();
      expect(screen.queryByText('No recipes yet')).toBeNull();
      expect(
        screen.getByRole('link', { name: 'All recipes' })
      ).toBeInTheDocument();
    });

    it('shows the Bulgarian texts', () => {
      renderList(
        { filters: { ...NO_FILTERS, favoritesOnly: true }, recipes: [] },
        'bg'
      );

      expect(
        screen.getByRole('navigation', { name: 'Филтър на рецептите' })
      ).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Любими' })).toHaveAttribute(
        'href',
        '/bg/recipes?favorites=1'
      );
      expect(screen.getByText('Още няма любими')).toBeInTheDocument();
    });
  });

  describe('search and filters', () => {
    const searching = {
      ...NO_FILTERS,
      terms: ['tomato', 'soup'],
      maxMinutes: 30 as const,
      diet: 'VeganDiet' as const,
      cuisine: 'italian',
    };

    it('offers an empty search form and no way to clear it', () => {
      renderList({ cuisines: ['Bulgarian', 'Italian'] });

      const form = screen.getByRole('search', { name: 'Search recipes' });
      expect(form).toHaveAttribute('method', 'get');
      // No action: the form sends the user back to the same page.
      expect(form).not.toHaveAttribute('action');
      expect(
        screen.getByRole('searchbox', { name: 'Search recipes' })
      ).toHaveValue('');
      expect(screen.getByRole('combobox', { name: 'Time' })).toHaveValue('');
      expect(screen.getByRole('combobox', { name: 'Diet' })).toHaveValue('');
      expect(screen.getByRole('combobox', { name: 'Cuisine' })).toHaveValue('');
      expect(
        screen.getByRole('button', { name: 'Search' })
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('link', { name: 'Clear search and filters' })
      ).toBeNull();
      expect(form.querySelector('input[name="favorites"]')).toBeNull();
    });

    it('names the fields the way the page reads them', () => {
      renderList({ cuisines: ['Bulgarian', 'Italian'] });

      expect(
        screen.getByRole('searchbox', { name: 'Search recipes' })
      ).toHaveAttribute('name', 'q');
      expect(
        within(screen.getByRole('combobox', { name: 'Time' }))
          .getAllByRole('option')
          .map(option => [option.textContent, option.getAttribute('value')])
      ).toEqual([
        ['Any time', ''],
        ['Up to 15 min', '15'],
        ['Up to 30 min', '30'],
        ['Up to 60 min', '60'],
        ['Up to 120 min', '120'],
      ]);
      const diets = within(
        screen.getByRole('combobox', { name: 'Diet' })
      ).getAllByRole('option');
      expect(diets).toHaveLength(12);
      expect(diets[1]).toHaveTextContent('Vegan');
      expect(diets[1]).toHaveValue('VeganDiet');
      expect(
        within(screen.getByRole('combobox', { name: 'Cuisine' }))
          .getAllByRole('option')
          .map(option => option.textContent)
      ).toEqual(['Any cuisine', 'Bulgarian', 'Italian']);
    });

    it('shows the search and the filters that are on', () => {
      renderList({ filters: searching, cuisines: ['Bulgarian', 'Italian'] });

      expect(
        screen.getByRole('searchbox', { name: 'Search recipes' })
      ).toHaveValue('tomato soup');
      expect(screen.getByRole('combobox', { name: 'Time' })).toHaveValue('30');
      expect(screen.getByRole('combobox', { name: 'Diet' })).toHaveValue(
        'VeganDiet'
      );
      // The link said "italian"; the list's spelling is the one selected.
      expect(screen.getByRole('combobox', { name: 'Cuisine' })).toHaveValue(
        'Italian'
      );
    });

    it('keeps a cuisine from the link that no recipe uses', () => {
      renderList({
        filters: { ...NO_FILTERS, cuisine: 'Greek' },
        cuisines: ['Italian'],
      });

      const select = screen.getByRole('combobox', { name: 'Cuisine' });
      expect(select).toHaveValue('Greek');
      expect(within(select).getAllByRole('option')).toHaveLength(3);
    });

    it('keeps the favorites tab on when the form is sent', () => {
      renderList({ filters: { ...NO_FILTERS, favoritesOnly: true } });

      expect(
        screen.getByRole('search').querySelector('input[name="favorites"]')
      ).toHaveValue('1');
    });

    it('clears the search and the filters but not the favorites tab', () => {
      renderList({ filters: { ...searching, favoritesOnly: true } });

      expect(
        screen.getByRole('link', { name: 'Clear search and filters' })
      ).toHaveAttribute('href', '/en/recipes?favorites=1');
    });

    it('keeps the search when switching between all and favorites', () => {
      renderList({ filters: searching });

      const nav = screen.getByRole('navigation', { name: 'Filter recipes' });
      const query = 'q=tomato+soup&time=30&diet=VeganDiet&cuisine=italian';
      expect(
        within(nav).getByRole('link', { name: 'All recipes' })
      ).toHaveAttribute('href', `/en/recipes?${query}`);
      expect(
        within(nav).getByRole('link', { name: 'Favorites' })
      ).toHaveAttribute('href', `/en/recipes?${query}&favorites=1`);
    });

    it('keeps the search while moving between pages', () => {
      renderList({ filters: searching, page: 2, hasNextPage: true });

      const query = 'q=tomato+soup&time=30&diet=VeganDiet&cuisine=italian';
      expect(screen.getByRole('link', { name: 'Previous' })).toHaveAttribute(
        'href',
        `/en/recipes?${query}`
      );
      expect(screen.getByRole('link', { name: 'Next' })).toHaveAttribute(
        'href',
        `/en/recipes?${query}&page=3`
      );
    });

    it('says that nothing matches, not that the library is empty', () => {
      renderList({ filters: searching, recipes: [] });

      expect(screen.getByText('No recipes match')).toBeInTheDocument();
      expect(screen.queryByText('No recipes yet')).toBeNull();
      expect(screen.queryByText('No favorites yet')).toBeNull();
      expect(screen.queryByRole('list')).toBeNull();
    });

    it('says that nothing matches among the favorites too', () => {
      renderList({
        filters: { ...searching, favoritesOnly: true },
        recipes: [],
      });

      expect(screen.getByText('No recipes match')).toBeInTheDocument();
      expect(screen.queryByText('No favorites yet')).toBeNull();
    });

    it('starts the form again when the applied filters change', async () => {
      const user = userEvent.setup();
      const list = (filters: typeof NO_FILTERS) => (
        <NextIntlClientProvider locale="en" messages={en}>
          <RecipeList
            recipes={recipes}
            page={1}
            hasNextPage={false}
            filters={filters}
            cuisines={['Italian']}
            favoriteAction={vi.fn()}
          />
        </NextIntlClientProvider>
      );
      const { rerender } = render(
        list({ ...NO_FILTERS, terms: ['soup'], maxMinutes: 30 })
      );

      // Edits that were never sent...
      await user.clear(screen.getByRole('searchbox'));
      await user.type(screen.getByRole('searchbox'), 'pizza');
      await user.selectOptions(
        screen.getByRole('combobox', { name: 'Time' }),
        '60'
      );
      // ...must not survive "Clear search and filters": it is a link, so the
      // same form stays on the page and only its props change.
      rerender(list(NO_FILTERS));

      expect(screen.getByRole('searchbox')).toHaveValue('');
      expect(screen.getByRole('combobox', { name: 'Time' })).toHaveValue('');
      const sent = new FormData(screen.getByRole('search') as HTMLFormElement);
      expect(sent.get('q')).toBe('');
      expect(sent.get('time')).toBe('');
    });

    it('shows the Bulgarian texts', () => {
      renderList(
        { filters: searching, recipes: [], cuisines: ['Българска'] },
        'bg'
      );

      expect(
        screen.getByRole('search', { name: 'Търсене на рецепти' })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('combobox', { name: 'Време' })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('combobox', { name: 'Диета' })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('combobox', { name: 'Кухня' })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('option', { name: 'До 30 мин' })
      ).toBeInTheDocument();
      expect(screen.getByRole('option', { name: 'Веган' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Търси' })).toBeInTheDocument();
      expect(
        screen.getByRole('link', { name: 'Изчисти търсенето и филтрите' })
      ).toBeInTheDocument();
      expect(screen.getByText('Няма подходящи рецепти')).toBeInTheDocument();
    });
  });

  describe('photos', () => {
    const withPhoto: RecipeSummary[] = [
      { ...recipes[0], imagePublicId: 'folder/abc' },
      recipes[1],
    ];

    it('shows the photo of a recipe that has one, without alt text', () => {
      const { container } = renderList({ recipes: withPhoto });

      // The card's link already names the recipe, so the picture is decorative.
      const image = container.querySelector('img');
      expect(image).toHaveAttribute('src', 'folder/abc');
      expect(image).toHaveAttribute('alt', '');
      expect(container.querySelectorAll('img')).toHaveLength(1);
    });

    it('keeps the recipe name as the one name of the card link', () => {
      renderList({ recipes: withPhoto });

      expect(screen.getByRole('link', { name: 'Tomato soup' })).toHaveAttribute(
        'href',
        '/en/recipes/a1'
      );
    });

    it('shows no picture for a recipe without a photo', () => {
      const { container } = renderList();

      expect(container.querySelectorAll('img')).toHaveLength(0);
    });

    describe('while the public cloud name is not set', () => {
      afterEach(() => {
        vi.unstubAllEnvs();
      });

      it('shows the placeholder, not a broken image', () => {
        vi.stubEnv('NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME', '');

        const { container } = renderList({ recipes: withPhoto });

        // A public id as `src` would be an application-relative address.
        expect(container.querySelectorAll('img')).toHaveLength(0);
        expect(screen.getByRole('link', { name: 'Tomato soup' })).toBeVisible();
      });
    });
  });

  describe('pagination', () => {
    it('shows no page links when everything fits on one page', () => {
      renderList();

      expect(
        screen.queryByRole('navigation', { name: 'Recipe pages' })
      ).toBeNull();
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
