import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/__tests__/render-with-intl';
import {
  EMPTY_RECIPE_FORM_STATE,
  type RecipeFormState,
} from '@/lib/recipes/recipe-form-state';
import { RecipeForm } from './RecipeForm';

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

  it('tells assistive technology that only the name is required', () => {
    renderWithIntl(<RecipeForm action={vi.fn()} />);

    expect(screen.getByLabelText('Name')).toBeRequired();
    expect(screen.getByLabelText('Servings')).not.toBeRequired();
    expect(screen.getByLabelText('Prep time (minutes)')).not.toBeRequired();
  });
});
