import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { RecipeRowFields } from './RecipeRowFields';

const renderFields = (
  props: Partial<Parameters<typeof RecipeRowFields>[0]> = {}
) =>
  render(
    <form aria-label="recipe">
      <RecipeRowFields
        name="ingredients"
        legend="Ingredients"
        initialRows={[]}
        rowLabel={number => `Ingredient ${number}`}
        removeLabel={number => `Remove ingredient ${number}`}
        addLabel="Add ingredient"
        {...props}
      />
    </form>
  );

const submitted = () =>
  new FormData(screen.getByRole('form', { name: 'recipe' }) as HTMLFormElement);

describe('RecipeRowFields', () => {
  it('starts with one empty row and cannot remove the last row', () => {
    renderFields();

    expect(screen.getByRole('group', { name: 'Ingredients' })).toBeVisible();
    expect(screen.getAllByRole('textbox')).toHaveLength(1);
    expect(
      screen.getByRole('button', { name: 'Remove ingredient 1' })
    ).toBeDisabled();
  });

  it('starts with the rows it is given', () => {
    renderFields({ initialRows: ['4 tomatoes', '1 onion'] });

    expect(screen.getByLabelText('Ingredient 1')).toHaveValue('4 tomatoes');
    expect(screen.getByLabelText('Ingredient 2')).toHaveValue('1 onion');
  });

  it('adds a row and submits every row under the field name', async () => {
    const user = userEvent.setup();
    renderFields();

    await user.type(screen.getByLabelText('Ingredient 1'), 'salt');
    await user.click(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.type(screen.getByLabelText('Ingredient 2'), 'pepper');

    expect(submitted().getAll('ingredients')).toEqual(['salt', 'pepper']);
  });

  it('removes a row and keeps what was typed in the others', async () => {
    const user = userEvent.setup();
    renderFields({ initialRows: ['a', 'b', 'c'] });

    await user.type(screen.getByLabelText('Ingredient 3'), '!');
    await user.click(
      screen.getByRole('button', { name: 'Remove ingredient 2' })
    );

    expect(submitted().getAll('ingredients')).toEqual(['a', 'c!']);
    expect(screen.getAllByRole('textbox')).toHaveLength(2);
  });

  it('keeps row ids unique after a removal and an add', async () => {
    const user = userEvent.setup();
    renderFields({ initialRows: ['a', 'b'] });

    await user.click(
      screen.getByRole('button', { name: 'Remove ingredient 1' })
    );
    await user.click(screen.getByRole('button', { name: 'Add ingredient' }));
    await user.type(screen.getByLabelText('Ingredient 2'), 'new');

    expect(submitted().getAll('ingredients')).toEqual(['b', 'new']);
  });

  it('can use paragraphs for long rows', () => {
    renderFields({ name: 'steps', multiline: true, initialRows: ['Mix.'] });

    expect(screen.getByRole('textbox').tagName).toBe('TEXTAREA');
  });

  it('shows a hint and an error tied to the group', () => {
    renderFields({
      hint: 'One per line.',
      error: 'Please fill in this field.',
    });

    expect(screen.getByText('One per line.')).toBeInTheDocument();
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Please fill in this field.');
    expect(screen.getByRole('group')).toHaveAccessibleDescription(
      'Please fill in this field.'
    );
    expect(screen.getByRole('textbox')).toBeInvalid();
    // Each row points at the error too, so it is read when the row is revisited.
    expect(screen.getByRole('textbox')).toHaveAccessibleDescription(
      'Please fill in this field.'
    );
  });

  it('gives every row the error as its description', () => {
    renderFields({
      initialRows: ['a', 'b'],
      error: 'Please fill in this field.',
    });

    for (const row of screen.getAllByRole('textbox')) {
      expect(row).toHaveAccessibleDescription('Please fill in this field.');
    }
  });

  it('shows no alert when there is no error', () => {
    renderFields();

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('textbox')).toBeValid();
  });
});
