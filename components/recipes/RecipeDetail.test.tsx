import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeRecipeInput } from '@/__tests__/recipe-fixtures';
import { renderWithIntl } from '@/__tests__/render-with-intl';
import type { RecipeRow } from '@/lib/db/schema';
import { buildRecipeJsonLd } from '@/lib/recipes/recipe-json-ld';
import { RecipeDetail } from './RecipeDetail';

const input = makeRecipeInput();
const actions = { favoriteAction: vi.fn(), deleteAction: vi.fn() };

const recipe: RecipeRow = {
  id: 'a1',
  userId: 'user-1',
  data: buildRecipeJsonLd(input),
  name: input.name,
  language: 'en',
  prepMinutes: 10,
  cookMinutes: 20,
  totalMinutes: 30,
  isFavorite: false,
  imagePublicId: null,
  sourceUrl: null,
  cuisine: null,
  diets: [],
  equipment: [],
  createdAt: new Date(0),
  updatedAt: new Date(0),
};

describe('RecipeDetail', () => {
  it('shows the name, the facts, the ingredients and the steps', () => {
    renderWithIntl(
      <RecipeDetail
        {...actions}
        recipe={recipe}
        ingredients={input.ingredients}
      />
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

  describe('photo', () => {
    it('shows the photo, with the recipe name as its alt text', () => {
      renderWithIntl(
        <RecipeDetail
          {...actions}
          recipe={{ ...recipe, imagePublicId: 'folder/abc' }}
          ingredients={input.ingredients}
        />
      );

      const image = screen.getByRole('img', { name: 'Tomato soup' });
      expect(image).toHaveAttribute('src', 'folder/abc');
      // The main picture of the page loads first.
      expect(image).toHaveAttribute('data-priority', 'true');
    });

    it('shows no picture for a recipe without a photo', () => {
      renderWithIntl(
        <RecipeDetail
          {...actions}
          recipe={recipe}
          ingredients={input.ingredients}
        />
      );

      expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });

    it('shows no broken picture while the public cloud name is not set', () => {
      vi.stubEnv('NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME', '');
      try {
        renderWithIntl(
          <RecipeDetail
            {...actions}
            recipe={{ ...recipe, imagePublicId: 'folder/abc' }}
            ingredients={input.ingredients}
          />
        );

        expect(screen.queryByRole('img')).not.toBeInTheDocument();
      } finally {
        vi.unstubAllEnvs();
      }
    });
  });

  describe('servings scaling', () => {
    it('offers the scaler and scales the ingredient lines', async () => {
      const user = userEvent.setup();
      renderWithIntl(
        <RecipeDetail
          {...actions}
          recipe={recipe}
          ingredients={input.ingredients}
        />
      );

      await user.click(screen.getByRole('button', { name: 'More servings' }));
      await user.click(screen.getByRole('button', { name: 'More servings' }));

      expect(screen.getByText('6 servings')).toBeInTheDocument();
      const [ingredients] = screen.getAllByRole('list');
      expect(
        within(ingredients)
          .getAllByRole('listitem')
          .map(item => item.textContent)
      ).toEqual(['6 tomatoes', '1 ½ onion']);
    });

    it('has no scaler when the recipe gives no servings', () => {
      const noServings: RecipeRow = {
        ...recipe,
        data: buildRecipeJsonLd(makeRecipeInput({ servings: null })),
      };
      renderWithIntl(
        <RecipeDetail
          {...actions}
          recipe={noServings}
          ingredients={input.ingredients}
        />
      );

      expect(
        screen.queryByRole('button', { name: 'More servings' })
      ).not.toBeInTheDocument();
    });
  });

  describe('optional facts', () => {
    const fullInput = makeRecipeInput({
      description: 'A simple soup.',
      category: 'Dinner',
      cuisine: 'Bulgarian',
      keywords: ['soup', 'easy'],
      diets: ['VeganDiet', 'GlutenFreeDiet'],
      calories: 250,
      protein: 12.5,
      sodium: 1300,
      sourceUrl: 'https://www.example.com/soups/tomato',
    });
    const fullRecipe: RecipeRow = {
      ...recipe,
      data: buildRecipeJsonLd(fullInput),
    };

    it('shows the description, category, cuisine, diets and keywords', () => {
      renderWithIntl(
        <RecipeDetail
          {...actions}
          recipe={fullRecipe}
          ingredients={input.ingredients}
        />
      );

      expect(screen.getByText('A simple soup.')).toBeInTheDocument();
      expect(screen.getByText('Category')).toBeInTheDocument();
      expect(screen.getByText('Dinner')).toBeInTheDocument();
      expect(screen.getByText('Cuisine')).toBeInTheDocument();
      expect(screen.getByText('Bulgarian')).toBeInTheDocument();

      const diets = screen.getByRole('region', { name: 'Suitable for' });
      expect(
        within(diets)
          .getAllByRole('listitem')
          .map(item => item.textContent)
      ).toEqual(['Vegan', 'Gluten-free']);
      const keywords = screen.getByRole('region', { name: 'Keywords' });
      expect(
        within(keywords)
          .getAllByRole('listitem')
          .map(item => item.textContent)
      ).toEqual(['soup', 'easy']);
    });

    it('shows only the nutrition facts that were given, with units', () => {
      renderWithIntl(
        <RecipeDetail
          {...actions}
          recipe={fullRecipe}
          ingredients={input.ingredients}
        />
      );

      expect(
        screen.getByRole('heading', { name: 'Nutrition per serving' })
      ).toBeInTheDocument();
      expect(screen.getByText('250 kcal')).toBeInTheDocument();
      expect(screen.getByText('12.5 g')).toBeInTheDocument();
      expect(screen.getByText('1,300 mg')).toBeInTheDocument();
      expect(screen.getByText('Calories')).toBeInTheDocument();
      expect(screen.queryByText('Fat')).toBeNull();
    });

    it('links to the source in a new tab, showing the site name', () => {
      renderWithIntl(
        <RecipeDetail
          {...actions}
          recipe={fullRecipe}
          ingredients={input.ingredients}
        />
      );

      const link = screen.getByRole('link', {
        name: 'example.com (opens in a new tab)',
      });
      expect(link).toHaveAttribute(
        'href',
        'https://www.example.com/soups/tomato'
      );
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    });

    it.each(['javascript:alert(1)', 'https://%'])(
      'never makes a link out of %j and still renders',
      address => {
        renderWithIntl(
          <RecipeDetail
            {...actions}
            recipe={{
              ...recipe,
              data: { ...buildRecipeJsonLd(input), isBasedOn: address },
            }}
            ingredients={input.ingredients}
          />
        );

        expect(
          screen.getByRole('heading', { level: 1, name: 'Tomato soup' })
        ).toBeInTheDocument();
        expect(screen.queryByText('Source:')).toBeNull();
        expect(screen.queryByRole('link', { name: /new tab/ })).toBeNull();
      }
    );

    it('shows repeated ingredient and step lines each time', () => {
      const repeated = makeRecipeInput({
        ingredients: ['1 egg', '1 egg'],
        steps: ['Stir.', 'Stir.'],
      });
      const errors = vi.spyOn(console, 'error').mockImplementation(() => {});

      renderWithIntl(
        <RecipeDetail
          {...actions}
          recipe={{ ...recipe, data: buildRecipeJsonLd(repeated) }}
          ingredients={repeated.ingredients}
        />
      );

      expect(screen.getAllByText('1 egg')).toHaveLength(2);
      expect(screen.getAllByText('Stir.')).toHaveLength(2);
      // React reports a duplicate key through console.error.
      expect(errors).not.toHaveBeenCalled();
      errors.mockRestore();
    });

    it('shows nothing extra for a recipe without them', () => {
      renderWithIntl(
        <RecipeDetail
          {...actions}
          recipe={recipe}
          ingredients={input.ingredients}
        />
      );

      for (const heading of [
        'Suitable for',
        'Keywords',
        'Nutrition per serving',
      ]) {
        expect(screen.queryByRole('heading', { name: heading })).toBeNull();
      }
      expect(screen.queryByText('Category')).toBeNull();
      expect(screen.queryByText('Cuisine')).toBeNull();
      expect(screen.queryByText(/Source/)).toBeNull();
    });

    it('shows the Bulgarian texts and number format', () => {
      renderWithIntl(
        <RecipeDetail
          {...actions}
          recipe={{ ...fullRecipe, language: 'bg' }}
          ingredients={input.ingredients}
        />,
        'bg'
      );

      expect(
        screen.getByRole('heading', { name: 'Хранителна стойност на порция' })
      ).toBeInTheDocument();
      expect(screen.getByText('250 ккал')).toBeInTheDocument();
      expect(screen.getByText('12,5 г')).toBeInTheDocument();
      expect(screen.getByText('Веган')).toBeInTheDocument();
      expect(screen.getByText('Без глутен')).toBeInTheDocument();
      expect(
        screen.getByRole('link', {
          name: 'example.com (отваря се в нов раздел)',
        })
      ).toBeInTheDocument();
    });
  });

  describe('actions', () => {
    const submitted = (action: ReturnType<typeof vi.fn>) =>
      action.mock.calls[0][0] as FormData;

    it('links to the edit form', () => {
      renderWithIntl(
        <RecipeDetail
          {...actions}
          recipe={recipe}
          ingredients={input.ingredients}
        />
      );

      expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute(
        'href',
        '/en/recipes/a1/edit'
      );
    });

    it('marks a recipe as a favorite', async () => {
      const user = userEvent.setup();
      const favoriteAction = vi.fn();
      renderWithIntl(
        <RecipeDetail
          recipe={recipe}
          ingredients={input.ingredients}
          favoriteAction={favoriteAction}
          deleteAction={vi.fn()}
        />
      );

      const heart = screen.getByRole('button', {
        name: 'Favorite: Tomato soup',
      });
      expect(heart).toHaveAttribute('aria-pressed', 'false');
      await user.click(heart);

      await waitFor(() => expect(favoriteAction).toHaveBeenCalledTimes(1));
      const data = submitted(favoriteAction);
      expect(data.get('recipeId')).toBe('a1');
      expect(data.get('favorite')).toBe('true');
      expect(data.get('locale')).toBe('en');
    });

    it('removes the mark from a favorite', async () => {
      const user = userEvent.setup();
      const favoriteAction = vi.fn();
      renderWithIntl(
        <RecipeDetail
          recipe={{ ...recipe, isFavorite: true }}
          ingredients={input.ingredients}
          favoriteAction={favoriteAction}
          deleteAction={vi.fn()}
        />
      );

      const heart = screen.getByRole('button', {
        name: 'Favorite: Tomato soup',
      });
      expect(heart).toHaveAttribute('aria-pressed', 'true');
      await user.click(heart);

      await waitFor(() => expect(favoriteAction).toHaveBeenCalledTimes(1));
      expect(submitted(favoriteAction).get('favorite')).toBe('false');
    });

    it('asks before deleting, and deletes nothing when canceled', async () => {
      const user = userEvent.setup();
      const deleteAction = vi.fn();
      renderWithIntl(
        <RecipeDetail
          recipe={recipe}
          ingredients={input.ingredients}
          favoriteAction={vi.fn()}
          deleteAction={deleteAction}
        />
      );

      expect(screen.queryByRole('alertdialog')).toBeNull();
      await user.click(screen.getByRole('button', { name: 'Delete' }));

      const dialog = await screen.findByRole('alertdialog', {
        name: 'Delete “Tomato soup”?',
      });
      expect(dialog).toHaveAccessibleDescription(
        'This deletes the recipe and its ingredients for good. It cannot be undone.'
      );
      // Focus starts on the safe choice.
      expect(screen.getByRole('button', { name: 'Keep recipe' })).toHaveFocus();

      await user.click(screen.getByRole('button', { name: 'Keep recipe' }));

      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
      expect(deleteAction).not.toHaveBeenCalled();
    });

    it('deletes the recipe once the user confirms', async () => {
      const user = userEvent.setup();
      const deleteAction = vi.fn();
      renderWithIntl(
        <RecipeDetail
          recipe={recipe}
          ingredients={input.ingredients}
          favoriteAction={vi.fn()}
          deleteAction={deleteAction}
        />
      );

      await user.click(screen.getByRole('button', { name: 'Delete' }));
      await user.click(
        await screen.findByRole('button', { name: 'Delete recipe' })
      );

      await waitFor(() => expect(deleteAction).toHaveBeenCalledTimes(1));
      const data = submitted(deleteAction);
      expect(data.get('recipeId')).toBe('a1');
      expect(data.get('locale')).toBe('en');
    });

    it('closes the dialog with the Escape key without deleting', async () => {
      const user = userEvent.setup();
      const deleteAction = vi.fn();
      renderWithIntl(
        <RecipeDetail
          recipe={recipe}
          ingredients={input.ingredients}
          favoriteAction={vi.fn()}
          deleteAction={deleteAction}
        />
      );

      await user.click(screen.getByRole('button', { name: 'Delete' }));
      await screen.findByRole('alertdialog');
      await user.keyboard('{Escape}');

      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
      expect(deleteAction).not.toHaveBeenCalled();
    });

    it('shows the Bulgarian texts', async () => {
      const user = userEvent.setup();
      renderWithIntl(
        <RecipeDetail
          {...actions}
          recipe={recipe}
          ingredients={input.ingredients}
        />,
        'bg'
      );

      expect(screen.getByRole('link', { name: 'Редактирай' })).toHaveAttribute(
        'href',
        '/bg/recipes/a1/edit'
      );
      expect(
        screen.getByRole('button', { name: 'Любима: Tomato soup' })
      ).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Изтрий' }));
      expect(
        await screen.findByRole('alertdialog', {
          name: 'Да изтрия ли „Tomato soup“?',
        })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Изтрий рецептата' })
      ).toBeInTheDocument();
    });
  });

  it('links back to the list', () => {
    renderWithIntl(
      <RecipeDetail {...actions} recipe={recipe} ingredients={['salt']} />
    );

    expect(
      screen.getByRole('link', { name: 'Back to recipes' })
    ).toHaveAttribute('href', '/en/recipes');
  });

  it('leaves out the facts that were not given', () => {
    renderWithIntl(
      <RecipeDetail
        {...actions}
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
        {...actions}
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
      <RecipeDetail
        {...actions}
        recipe={{ ...recipe, language: 'bg' }}
        ingredients={input.ingredients}
      />,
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

  it('keeps the units of an English recipe English on a Bulgarian page', () => {
    renderWithIntl(
      <RecipeDetail
        {...actions}
        recipe={{
          ...recipe,
          data: buildRecipeJsonLd({
            ...input,
            calories: 250,
            protein: 12.5,
            sodium: 1300,
          }),
        }}
        ingredients={input.ingredients}
      />,
      'bg'
    );

    // The page chrome follows the page ...
    expect(
      screen.getByRole('heading', { name: 'Съставки' })
    ).toBeInTheDocument();
    // ... but the numbers with their units belong to the recipe.
    expect(screen.getByText('10 min')).toBeInTheDocument();
    expect(screen.getByText('250 kcal')).toBeInTheDocument();
    expect(screen.getByText('12.5 g')).toBeInTheDocument();
    expect(screen.getByText('1,300 mg')).toBeInTheDocument();
    expect(screen.queryByText(/мин|ккал/)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveAttribute(
      'lang',
      'en'
    );
  });

  it('keeps the units of a Bulgarian recipe Bulgarian on an English page', () => {
    renderWithIntl(
      <RecipeDetail
        {...actions}
        recipe={{ ...recipe, language: 'bg' }}
        ingredients={input.ingredients}
      />
    );

    expect(screen.getByText('10 мин')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Ingredients' })
    ).toBeInTheDocument();
  });
});

describe('RecipeDetail: language of the recipe values', () => {
  it('marks the times and nutrition values with the language of the recipe', () => {
    renderWithIntl(
      <RecipeDetail
        {...actions}
        recipe={{
          ...recipe,
          data: buildRecipeJsonLd({ ...input, calories: 250 }),
        }}
        ingredients={input.ingredients}
      />,
      'bg'
    );

    expect(screen.getByText('10 min')).toHaveAttribute('lang', 'en');
    expect(screen.getByText('250 kcal')).toHaveAttribute('lang', 'en');
    // The label of a fact stays in the page language, without a language mark.
    expect(screen.getByText('Подготовка')).not.toHaveAttribute('lang');
  });
});

describe('RecipeDetail: equipment', () => {
  it('lists the equipment the recipe needs', () => {
    renderWithIntl(
      <RecipeDetail
        recipe={{
          ...recipe,
          data: buildRecipeJsonLd(
            makeRecipeInput({ equipment: ['oven', 'mixer'] })
          ),
        }}
        ingredients={['flour']}
        favoriteAction={vi.fn()}
        deleteAction={vi.fn()}
      />
    );

    const region = screen.getByRole('region', { name: 'Equipment' });
    expect(within(region).getByText('Oven')).toBeInTheDocument();
    expect(within(region).getByText('Mixer')).toBeInTheDocument();
  });
});
