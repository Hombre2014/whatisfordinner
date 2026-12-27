import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/__tests__/render-with-intl';
import type { PickerGroup } from '@/lib/kitchen/ingredient-picker';
import { CorrectionForm, type CorrectionLineView } from './CorrectionForm';

const LINE: CorrectionLineView = {
  recipeId: '0b9f5d7e-2d3a-4c36-9b1e-6f4a8c1d2e3f',
  recipeName: 'Soup',
  position: 2,
  originalText: '2 onions',
  name: 'onions',
};
const GROUPS: PickerGroup[] = [
  { category: 'produce', items: [{ id: 'onion-id', label: 'Onion' }] },
];

describe('CorrectionForm', () => {
  it('shows the recipe and the line as written', () => {
    renderWithIntl(
      <CorrectionForm line={LINE} groups={GROUPS} action={vi.fn()} />
    );

    expect(screen.getByText('From Soup')).toBeInTheDocument();
    expect(screen.getByText('2 onions')).toBeInTheDocument();
  });

  it('sends the chosen ingredient, with the line, and reports the link', async () => {
    const action = vi.fn().mockResolvedValue({ attempt: 1, status: 'saved' });
    renderWithIntl(
      <CorrectionForm line={LINE} groups={GROUPS} action={action} />
    );

    await userEvent.selectOptions(
      screen.getByLabelText('Ingredient'),
      'onion-id'
    );
    await userEvent.click(screen.getByRole('button', { name: 'Link' }));

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Linked.')
    );
    const sent = action.mock.calls[0][1] as FormData;
    expect(sent.get('ingredientId')).toBe('onion-id');
    expect(sent.get('recipeId')).toBe(LINE.recipeId);
    expect(sent.get('position')).toBe('2');
    expect(sent.get('originalText')).toBe('2 onions');
    expect(sent.get('teach')).toBe('on');
  });

  it('lets the user choose not to remember the spelling', async () => {
    const action = vi.fn().mockResolvedValue({ attempt: 1, status: 'saved' });
    renderWithIntl(
      <CorrectionForm line={LINE} groups={GROUPS} action={action} />
    );

    await userEvent.selectOptions(
      screen.getByLabelText('Ingredient'),
      'onion-id'
    );
    await userEvent.click(
      screen.getByRole('checkbox', {
        name: 'Remember this spelling for everyone',
      })
    );
    await userEvent.click(screen.getByRole('button', { name: 'Link' }));

    await waitFor(() => expect(action).toHaveBeenCalled());
    expect((action.mock.calls[0][1] as FormData).get('teach')).toBeNull();
  });
});
