import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { Activity } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import en from '@/messages/en.json';
import { renderWithIntl } from '@/__tests__/render-with-intl';
import {
  EMPTY_RECIPE_FORM_STATE,
  type RecipeFormState,
} from '@/lib/recipes/recipe-form-state';
import { EMPTY_RECIPE_FORM_VALUES } from '@/lib/recipes/recipe-input';
import { RecipeForm } from './RecipeForm';

// A browser-only step; the form test only needs "a small copy comes back".
vi.mock('@/lib/images/shrink-image', () => ({
  shrinkImage: vi.fn(
    async () => new File(['small'], 'photo.jpg', { type: 'image/jpeg' })
  ),
}));

const failed = (changes: Partial<RecipeFormState>): RecipeFormState => ({
  ...EMPTY_RECIPE_FORM_STATE,
  attempt: 1,
  ...changes,
});

describe('RecipeForm', () => {
  it('shows every field with a label', () => {
    renderWithIntl(<RecipeForm action={vi.fn()} />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Add a recipe' })
    ).toBeInTheDocument();
    for (const label of [
      'Name',
      'Recipe language',
      'Prep time (minutes)',
      'Cook time (minutes)',
      'Servings',
      'Ingredient 1',
      'Step 1',
    ]) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: 'Save recipe' })).toBeEnabled();
    expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute(
      'href',
      '/en/recipes'
    );
  });

  it('offers both languages and preselects the page language', () => {
    renderWithIntl(<RecipeForm action={vi.fn()} />, 'bg');

    const select = screen.getByLabelText('Език на рецептата');
    expect(select).toHaveValue('bg');
    expect(select).toHaveDisplayValue('Български');
    expect(screen.getByRole('option', { name: 'English' })).toBeInTheDocument();
  });

  it('submits what was typed, with the page language', async () => {
    const user = userEvent.setup();
    const action = vi.fn(async () => failed({}));
    renderWithIntl(<RecipeForm action={action} />, 'bg');

    await user.type(screen.getByLabelText('Име'), 'Баница');
    await user.type(screen.getByLabelText('Съставка 1'), 'сирене');
    await user.click(screen.getByRole('button', { name: 'Добави съставка' }));
    await user.type(screen.getByLabelText('Съставка 2'), 'кори');
    await user.type(screen.getByLabelText('Стъпка 1'), 'Опечи.');
    await user.type(screen.getByLabelText('Порции'), '6');
    await user.click(screen.getByRole('button', { name: 'Запази рецептата' }));

    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    const data = (action.mock.calls[0] as unknown as [unknown, FormData])[1];
    expect(data.get('name')).toBe('Баница');
    expect(data.get('language')).toBe('bg');
    expect(data.get('locale')).toBe('bg');
    expect(data.getAll('ingredients')).toEqual(['сирене', 'кори']);
    expect(data.getAll('steps')).toEqual(['Опечи.']);
    expect(data.get('servings')).toBe('6');
  });

  it('shows a translated error next to each rejected field', async () => {
    const user = userEvent.setup();
    const action = vi.fn(async () =>
      failed({
        errors: {
          name: 'required',
          ingredients: 'required',
          servings: 'invalid',
          prepMinutes: 'invalid',
        },
      })
    );
    renderWithIntl(<RecipeForm action={action} />);

    await user.click(screen.getByRole('button', { name: 'Save recipe' }));

    expect(await screen.findAllByRole('alert')).toHaveLength(4);
    expect(screen.getByLabelText('Name')).toBeInvalid();
    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription(
      'Please fill in this field.'
    );
    expect(screen.getByLabelText('Servings')).toHaveAccessibleDescription(
      'This value is not valid.'
    );
    expect(screen.getByLabelText('Cook time (minutes)')).toBeValid();
  });

  it('fills the form in again after an error', async () => {
    const user = userEvent.setup();
    const action = vi.fn(async () =>
      failed({
        errors: { servings: 'invalid' },
        values: {
          ...EMPTY_RECIPE_FORM_VALUES,
          name: 'Tomato soup',
          language: 'bg',
          ingredients: ['4 tomatoes', '1 onion'],
          steps: ['Chop.'],
          prepMinutes: '10',
          cookMinutes: '',
          servings: '0',
        },
      })
    );
    renderWithIntl(<RecipeForm action={action} />);

    await user.click(screen.getByRole('button', { name: 'Save recipe' }));

    await waitFor(() =>
      expect(screen.getByLabelText('Name')).toHaveValue('Tomato soup')
    );
    expect(screen.getByLabelText('Recipe language')).toHaveValue('bg');
    expect(screen.getByLabelText('Ingredient 1')).toHaveValue('4 tomatoes');
    expect(screen.getByLabelText('Ingredient 2')).toHaveValue('1 onion');
    expect(screen.getByLabelText('Step 1')).toHaveValue('Chop.');
    expect(screen.getByLabelText('Prep time (minutes)')).toHaveValue(10);
    expect(screen.getByLabelText('Servings')).toHaveValue(0);
  });

  it('shows a problem with the whole form', async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <RecipeForm
        action={vi.fn(async () => failed({ formError: 'saveFailed' }))}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Save recipe' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The recipe could not be saved. Please try again.'
    );
  });

  it('disables the button while the recipe is being saved', async () => {
    const user = userEvent.setup();
    let finish: (state: RecipeFormState) => void = () => undefined;
    const action = vi.fn(
      () => new Promise<RecipeFormState>(resolve => (finish = resolve))
    );
    renderWithIntl(<RecipeForm action={action} />);

    await user.click(screen.getByRole('button', { name: 'Save recipe' }));

    expect(
      await screen.findByRole('button', { name: 'Saving…' })
    ).toBeDisabled();
    // The fields are locked too, so nothing typed now can be lost.
    expect(screen.getByLabelText('Name')).toBeDisabled();
    expect(screen.getByLabelText('Servings')).toBeDisabled();
    expect(screen.getByLabelText('Ingredient 1')).toBeDisabled();
    expect(screen.getByLabelText('Step 1')).toBeDisabled();
    expect(screen.getByLabelText('Recipe language')).toBeDisabled();

    finish(failed({}));
    expect(
      await screen.findByRole('button', { name: 'Save recipe' })
    ).toBeEnabled();
    expect(screen.getByLabelText('Name')).toBeEnabled();
  });

  it('still submits every field it had when the form was sent', async () => {
    const user = userEvent.setup();
    const action = vi.fn(async () => failed({}));
    renderWithIntl(<RecipeForm action={action} />);

    await user.type(screen.getByLabelText('Name'), 'Soup');
    await user.type(screen.getByLabelText('Ingredient 1'), 'salt');
    await user.click(screen.getByRole('button', { name: 'Save recipe' }));

    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    const data = (action.mock.calls[0] as unknown as [unknown, FormData])[1];
    expect(data.get('name')).toBe('Soup');
    expect(data.getAll('ingredients')).toEqual(['salt']);
    expect(data.get('locale')).toBe('en');
  });

  describe('editing a recipe', () => {
    const recipe = {
      id: 'r-1',
      imagePublicId: null,
      values: {
        ...EMPTY_RECIPE_FORM_VALUES,
        name: 'Tomato soup',
        language: 'bg',
        description: 'A soup.',
        ingredients: ['4 tomatoes', '1 onion'],
        steps: ['Chop.'],
        prepMinutes: '10',
        servings: '4',
        diets: ['VeganDiet'],
        calories: '250',
        sourceUrl: 'https://example.com/soup',
      },
    };

    it('says it is the edit form and links back to the recipe', () => {
      renderWithIntl(<RecipeForm action={vi.fn()} recipe={recipe} />);

      expect(
        screen.getByRole('heading', { level: 1, name: 'Edit recipe' })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Save changes' })
      ).toBeEnabled();
      expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute(
        'href',
        '/en/recipes/r-1'
      );
    });

    it('starts with the stored values, and opens the sections that have some', () => {
      renderWithIntl(<RecipeForm action={vi.fn()} recipe={recipe} />);

      expect(screen.getByLabelText('Name')).toHaveValue('Tomato soup');
      expect(screen.getByLabelText('Description')).toHaveValue('A soup.');
      expect(screen.getByLabelText('Recipe language')).toHaveValue('bg');
      expect(screen.getByLabelText('Ingredient 2')).toHaveValue('1 onion');
      expect(screen.getByLabelText('Step 1')).toHaveValue('Chop.');
      expect(screen.getByLabelText('Prep time (minutes)')).toHaveValue(10);
      expect(screen.getByLabelText('Servings')).toHaveValue(4);
      expect(screen.getByRole('checkbox', { name: 'Vegan' })).toBeChecked();
      expect(screen.getByLabelText('Calories (kcal)')).toHaveValue(250);
      for (const title of ['Diet', 'Nutrition', 'Source']) {
        expect(
          screen.getByText(title, { selector: 'summary' }).closest('details')
        ).toHaveAttribute('open');
      }
    });

    it('sends the changes, with the page language', async () => {
      const user = userEvent.setup();
      const action = vi.fn(async () => failed({}));
      renderWithIntl(<RecipeForm action={action} recipe={recipe} />);

      await user.clear(screen.getByLabelText('Name'));
      await user.type(screen.getByLabelText('Name'), 'Better soup');
      await user.click(screen.getByRole('checkbox', { name: 'Vegan' }));
      await user.click(screen.getByRole('button', { name: 'Save changes' }));

      await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
      const data = (action.mock.calls[0] as unknown as [unknown, FormData])[1];
      expect(data.get('name')).toBe('Better soup');
      expect(data.getAll('diets')).toEqual([]);
      expect(data.getAll('ingredients')).toEqual(['4 tomatoes', '1 onion']);
      expect(data.get('locale')).toBe('en');
    });

    it('shows the Bulgarian texts', () => {
      renderWithIntl(<RecipeForm action={vi.fn()} recipe={recipe} />, 'bg');

      expect(
        screen.getByRole('heading', { level: 1, name: 'Редактирай рецептата' })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Запази промените' })
      ).toBeEnabled();
    });
  });

  describe('optional fields', () => {
    const section = (title: string) =>
      screen.getByText(title, { selector: 'summary' }).closest('details')!;

    it('offers the basic extras and three folded sections', () => {
      renderWithIntl(<RecipeForm action={vi.fn()} />);

      for (const label of ['Description', 'Category', 'Cuisine', 'Keywords']) {
        expect(screen.getByLabelText(label)).toBeInTheDocument();
      }
      for (const title of ['Diet', 'Nutrition', 'Source']) {
        expect(section(title)).not.toHaveAttribute('open');
      }
      expect(screen.getByLabelText('Description').tagName).toBe('TEXTAREA');
      expect(screen.getByLabelText('Category')).toHaveAccessibleDescription(
        'For example Dinner or Dessert.'
      );
    });

    it('offers every diet, appliance and nutrition fact', () => {
      renderWithIntl(<RecipeForm action={vi.fn()} />);

      // 11 diets and 16 appliances.
      expect(screen.getAllByRole('checkbox')).toHaveLength(27);
      expect(screen.getByRole('checkbox', { name: 'Oven' })).not.toBeChecked();
      expect(screen.getByRole('checkbox', { name: 'Vegan' })).not.toBeChecked();
      for (const label of [
        'Calories (kcal)',
        'Protein (g)',
        'Carbohydrates (g)',
        'Fat (g)',
        'Saturated fat (g)',
        'Fiber (g)',
        'Sugar (g)',
        'Sodium (mg)',
      ]) {
        expect(screen.getByLabelText(label)).toHaveAttribute('type', 'number');
      }
      expect(
        screen.getByLabelText('Link to the original recipe')
      ).toHaveAttribute('type', 'url');
    });

    it('submits the folded fields too', async () => {
      const user = userEvent.setup();
      const action = vi.fn(async () => failed({}));
      renderWithIntl(<RecipeForm action={action} />);

      await user.type(screen.getByLabelText('Name'), 'Soup');
      await user.type(screen.getByLabelText('Description'), 'A soup.');
      await user.type(screen.getByLabelText('Category'), 'Dinner');
      await user.type(screen.getByLabelText('Cuisine'), 'Bulgarian');
      await user.type(screen.getByLabelText('Keywords'), 'soup, easy');
      await user.click(screen.getByRole('checkbox', { name: 'Vegan' }));
      await user.click(screen.getByRole('checkbox', { name: 'Halal' }));
      await user.type(screen.getByLabelText('Calories (kcal)'), '250');
      await user.type(screen.getByLabelText('Protein (g)'), '12.5');
      await user.type(
        screen.getByLabelText('Link to the original recipe'),
        'https://example.com/soup'
      );
      await user.click(screen.getByRole('button', { name: 'Save recipe' }));

      await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
      const data = (action.mock.calls[0] as unknown as [unknown, FormData])[1];
      expect(data.get('description')).toBe('A soup.');
      expect(data.get('category')).toBe('Dinner');
      expect(data.get('cuisine')).toBe('Bulgarian');
      expect(data.get('keywords')).toBe('soup, easy');
      expect(data.getAll('diets')).toEqual(['VeganDiet', 'HalalDiet']);
      expect(data.get('calories')).toBe('250');
      expect(data.get('protein')).toBe('12.5');
      expect(data.get('sourceUrl')).toBe('https://example.com/soup');
    });

    it('opens a section that has values, and fills it in again', async () => {
      const user = userEvent.setup();
      const action = vi.fn(async () =>
        failed({
          errors: { name: 'required' },
          values: {
            ...EMPTY_RECIPE_FORM_VALUES,
            diets: ['KosherDiet'],
            fat: '3.5',
            sourceUrl: 'https://example.com',
          },
        })
      );
      renderWithIntl(<RecipeForm action={action} />);

      await user.click(screen.getByRole('button', { name: 'Save recipe' }));

      await waitFor(() => expect(section('Diet')).toHaveAttribute('open'));
      expect(section('Nutrition')).toHaveAttribute('open');
      expect(section('Source')).toHaveAttribute('open');
      expect(screen.getByRole('checkbox', { name: 'Kosher' })).toBeChecked();
      expect(screen.getByRole('checkbox', { name: 'Vegan' })).not.toBeChecked();
      expect(screen.getByLabelText('Fat (g)')).toHaveValue(3.5);
      expect(screen.getByLabelText('Link to the original recipe')).toHaveValue(
        'https://example.com'
      );
    });

    it('opens a folded section that holds an error, so it is seen', async () => {
      const user = userEvent.setup();
      const action = vi.fn(async () =>
        failed({
          errors: { sodium: 'invalid', sourceUrl: 'invalid', diets: 'invalid' },
        })
      );
      renderWithIntl(<RecipeForm action={action} />);

      await user.click(screen.getByRole('button', { name: 'Save recipe' }));

      expect(await screen.findAllByRole('alert')).toHaveLength(3);
      for (const title of ['Diet', 'Nutrition', 'Source']) {
        expect(section(title)).toHaveAttribute('open');
      }
      expect(screen.getByLabelText('Sodium (mg)')).toBeInvalid();
      const dietGroup = screen.getByRole('group', { name: 'Suitable for' });
      expect(dietGroup).toHaveAttribute('aria-invalid', 'true');
      expect(dietGroup).toHaveAccessibleDescription(/not valid/);
      expect(
        screen.getByLabelText('Link to the original recipe')
      ).toHaveAccessibleDescription(
        'A web address that starts with http:// or https://. This value is not valid.'
      );
    });

    it('shows the Bulgarian labels', () => {
      renderWithIntl(<RecipeForm action={vi.fn()} />, 'bg');

      expect(screen.getByLabelText('Описание')).toBeInTheDocument();
      expect(
        screen.getByRole('checkbox', { name: 'Веган' })
      ).toBeInTheDocument();
      expect(screen.getByLabelText('Калории (ккал)')).toBeInTheDocument();
      expect(
        screen.getByText('Източник', { selector: 'summary' })
      ).toBeInTheDocument();
    });
  });

  describe('photo', () => {
    const bigPhoto = new File(['huge original'], 'IMG_0001.jpg', {
      type: 'image/jpeg',
    });

    beforeEach(() => {
      URL.createObjectURL = vi.fn(() => 'blob:preview');
      URL.revokeObjectURL = vi.fn();
    });

    /** What the action received in its form data. */
    const submitted = (action: ReturnType<typeof vi.fn>, call = 0) =>
      action.mock.calls[call][1] as FormData;

    const fillAndSave = async (user: ReturnType<typeof userEvent.setup>) => {
      await user.type(screen.getByLabelText('Name'), 'Soup');
      await user.click(screen.getByRole('button', { name: 'Save recipe' }));
    };

    it('sends the small copy of the photo, not the original', async () => {
      const user = userEvent.setup();
      const action = vi.fn(async () => failed({}));
      renderWithIntl(<RecipeForm action={action} />);

      await user.upload(screen.getByLabelText('Choose photo'), bigPhoto);
      await screen.findByRole('img', { name: 'The photo you chose' });
      await fillAndSave(user);

      await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
      const image = submitted(action).get('image') as File;
      expect(image.name).toBe('photo.jpg');
      expect(await image.text()).toBe('small');
    });

    it('sends no photo when none was chosen', async () => {
      const user = userEvent.setup();
      const action = vi.fn(async () => failed({}));
      renderWithIntl(<RecipeForm action={action} />);

      await fillAndSave(user);

      await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
      expect(submitted(action).has('image')).toBe(false);
      expect(submitted(action).has('removeImage')).toBe(false);
    });

    it('keeps the chosen photo after a submit with mistakes in it', async () => {
      const user = userEvent.setup();
      const action = vi
        .fn()
        .mockResolvedValueOnce(
          failed({
            errors: { name: 'required' },
            values: EMPTY_RECIPE_FORM_VALUES,
          })
        )
        .mockResolvedValue(failed({}));
      renderWithIntl(<RecipeForm action={action} />);

      await user.upload(screen.getByLabelText('Choose photo'), bigPhoto);
      await screen.findByRole('img', { name: 'The photo you chose' });
      await user.click(screen.getByRole('button', { name: 'Save recipe' }));
      await screen.findByText('Please fill in this field.');

      // The fields were rebuilt (a file input cannot be filled in again), but
      // the photo is still there and is sent again.
      expect(
        screen.getByRole('img', { name: 'The photo you chose' })
      ).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Save recipe' }));
      await waitFor(() => expect(action).toHaveBeenCalledTimes(2));
      expect(await (submitted(action, 1).get('image') as File).text()).toBe(
        'small'
      );
    });

    it('shows the problem with a photo the server refused', async () => {
      const user = userEvent.setup();
      const action = vi.fn(async () => failed({ formError: 'imageTooLarge' }));
      renderWithIntl(<RecipeForm action={action} />);

      await fillAndSave(user);

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'The photo is too large.'
      );
    });

    it.each([
      ['imageInvalid', 'The photo must be a JPEG, PNG or WebP picture.'],
      ['imageUnavailable', 'Photos are not available right now'],
      ['imageUploadFailed', 'The photo could not be uploaded'],
    ] as const)('words the photo error %s', async (formError, text) => {
      const user = userEvent.setup();
      renderWithIntl(
        <RecipeForm action={vi.fn(async () => failed({ formError }))} />
      );

      await fillAndSave(user);

      expect(await screen.findByRole('alert')).toHaveTextContent(text);
    });

    it('waits for a photo that is still being made smaller', async () => {
      const user = userEvent.setup();
      const { shrinkImage } = await import('@/lib/images/shrink-image');
      let finish: (file: File) => void = () => undefined;
      vi.mocked(shrinkImage).mockImplementationOnce(
        () =>
          new Promise<File>(resolve => {
            finish = resolve;
          })
      );
      renderWithIntl(<RecipeForm action={vi.fn()} />);

      await user.upload(screen.getByLabelText('Choose photo'), bigPhoto);

      expect(
        screen.getByRole('button', { name: 'Save recipe' })
      ).toBeDisabled();
      finish(new File(['small'], 'photo.jpg', { type: 'image/jpeg' }));
      await waitFor(() =>
        expect(
          screen.getByRole('button', { name: 'Save recipe' })
        ).toBeEnabled()
      );
    });

    it('shows the current photo of a recipe and can ask to remove it', async () => {
      const user = userEvent.setup();
      const action = vi.fn(async () => failed({}));
      renderWithIntl(
        <RecipeForm
          action={action}
          recipe={{
            id: 'r-1',
            imagePublicId: 'folder/abc',
            values: { ...EMPTY_RECIPE_FORM_VALUES, name: 'Tomato soup' },
          }}
        />
      );

      expect(screen.getByRole('img', { name: 'Tomato soup' })).toHaveAttribute(
        'src',
        'folder/abc'
      );
      await user.click(screen.getByRole('button', { name: 'Delete photo' }));
      await user.click(
        within(await screen.findByRole('alertdialog')).getByRole('button', {
          name: 'Delete photo',
        })
      );
      await user.click(screen.getByRole('button', { name: 'Save changes' }));

      await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
      expect(submitted(action).get('removeImage')).toBe('1');
      expect(submitted(action).has('image')).toBe(false);
    });
  });

  it('tells assistive technology that only the name is required', () => {
    renderWithIntl(<RecipeForm action={vi.fn()} />);

    expect(screen.getByLabelText('Name')).toBeRequired();
    expect(screen.getByLabelText('Servings')).not.toBeRequired();
    expect(screen.getByLabelText('Prep time (minutes)')).not.toBeRequired();
  });

  it('starts again from the recipe when the page is hidden and shown again', async () => {
    const user = userEvent.setup();
    const recipe = {
      id: 'r-1',
      values: { ...EMPTY_RECIPE_FORM_VALUES, name: 'Easy pancakes' },
      imagePublicId: null,
    };
    const Page = ({ hidden }: { hidden: boolean }) => (
      <NextIntlClientProvider locale="en" messages={en}>
        <Activity mode={hidden ? 'hidden' : 'visible'}>
          <RecipeForm action={vi.fn()} recipe={recipe} />
        </Activity>
      </NextIntlClientProvider>
    );
    const { rerender } = renderWithIntl(<Page hidden={false} />);

    await user.type(screen.getByLabelText('Name'), ' by Someone');
    expect(screen.getByLabelText('Name')).toHaveValue(
      'Easy pancakes by Someone'
    );

    // Leaving the page hides it; coming back shows the same tree again.
    rerender(<Page hidden />);
    rerender(<Page hidden={false} />);

    await waitFor(() =>
      expect(screen.getByLabelText('Name')).toHaveValue('Easy pancakes')
    );
  });

  it('shows the saved values when they arrive after the page was hidden', async () => {
    const user = userEvent.setup();
    const recipeNamed = (name: string) => ({
      id: 'r-1',
      values: { ...EMPTY_RECIPE_FORM_VALUES, name },
      imagePublicId: null,
    });
    const Page = ({ hidden, name }: { hidden: boolean; name: string }) => (
      <NextIntlClientProvider locale="en" messages={en}>
        <Activity mode={hidden ? 'hidden' : 'visible'}>
          <RecipeForm action={vi.fn()} recipe={recipeNamed(name)} />
        </Activity>
      </NextIntlClientProvider>
    );
    const { rerender } = renderWithIntl(
      <Page hidden={false} name="Easy pancakes" />
    );
    await user.type(screen.getByLabelText('Name'), ' edited');

    // The page is hidden first (the form restarts with the old props) ...
    rerender(<Page hidden name="Easy pancakes" />);
    // ... then the refreshed recipe arrives while it is still hidden ...
    rerender(<Page hidden name="Updated pancakes" />);
    // ... and the user comes back.
    rerender(<Page hidden={false} name="Updated pancakes" />);

    await waitFor(() =>
      expect(screen.getByLabelText('Name')).toHaveValue('Updated pancakes')
    );
  });
});
