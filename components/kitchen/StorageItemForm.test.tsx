import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/__tests__/render-with-intl';
import type { StorageFormState } from '@/lib/kitchen/storage-form-state';
import type { PickerGroup } from '@/lib/kitchen/ingredient-picker';
import { StorageItemForm } from './StorageItemForm';

const GROUPS: PickerGroup[] = [
  { category: 'dairy', items: [{ id: 'milk-id', label: 'Milk' }] },
];

const RESULT: StorageFormState = {
  attempt: 1,
  errors: {},
  formError: null,
  values: null,
  saved: false,
};

describe('StorageItemForm', () => {
  it('shows what the server says is wrong, next to the field', async () => {
    const action = vi.fn().mockResolvedValue({
      ...RESULT,
      errors: { name: true },
    });
    renderWithIntl(
      <StorageItemForm
        action={action}
        groups={GROUPS}
        location="fridge"
        onDone={vi.fn()}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText(/Enter a name/)).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveAttribute(
      'aria-invalid',
      'true'
    );
    expect(action).toHaveBeenCalledTimes(1);
  });

  it('fills an empty name from the picked ingredient', async () => {
    renderWithIntl(
      <StorageItemForm
        action={vi.fn()}
        groups={GROUPS}
        location="fridge"
        onDone={vi.fn()}
      />
    );

    await userEvent.selectOptions(
      screen.getByLabelText('Pick from the list (optional)'),
      'milk-id'
    );

    expect(screen.getByLabelText('Name')).toHaveValue('Milk');
  });

  it('keeps a name the user has typed when an ingredient is picked', async () => {
    renderWithIntl(
      <StorageItemForm
        action={vi.fn()}
        groups={GROUPS}
        location="fridge"
        onDone={vi.fn()}
      />
    );

    await userEvent.type(screen.getByLabelText('Name'), 'Oat milk');
    await userEvent.selectOptions(
      screen.getByLabelText('Pick from the list (optional)'),
      'milk-id'
    );

    expect(screen.getByLabelText('Name')).toHaveValue('Oat milk');
  });

  it('closes after a successful save', async () => {
    const onDone = vi.fn();
    const action = vi.fn().mockResolvedValue({ ...RESULT, saved: true });
    renderWithIntl(
      <StorageItemForm
        action={action}
        groups={GROUPS}
        location="fridge"
        onDone={onDone}
      />
    );

    await userEvent.type(screen.getByLabelText('Name'), 'Milk');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });

  it('shows the stored values when editing an item', () => {
    renderWithIntl(
      <StorageItemForm
        action={vi.fn()}
        groups={GROUPS}
        location="pantry"
        item={{
          id: 'item-1',
          location: 'pantry',
          name: 'Rice',
          ingredientId: null,
          quantity: 2,
          unit: 'kg',
          expiresOn: '2027-01-10',
        }}
        onDone={vi.fn()}
      />
    );

    expect(
      screen.getByRole('heading', { name: 'Edit item' })
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue('Rice');
    expect(screen.getByLabelText('Amount (optional)')).toHaveValue('2');
    expect(screen.getByLabelText('Use by (optional)')).toHaveValue(
      '2027-01-10'
    );
  });

  it('cancels without saving', async () => {
    const onDone = vi.fn();
    const action = vi.fn();
    renderWithIntl(
      <StorageItemForm
        action={action}
        groups={GROUPS}
        location="fridge"
        onDone={onDone}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onDone).toHaveBeenCalled();
    expect(action).not.toHaveBeenCalled();
  });
});

describe('StorageItemForm accessibility', () => {
  it('describes the picker by its hint and by its error when there is one', async () => {
    const action = vi.fn().mockResolvedValue({
      ...RESULT,
      errors: { ingredientId: true },
    });
    renderWithIntl(
      <StorageItemForm
        action={action}
        groups={GROUPS}
        location="fridge"
        onDone={vi.fn()}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    // The form is remounted with the result, so wait for the error before
    // looking the picker up.
    const error = await screen.findByText(
      'Choose an ingredient from the list.'
    );
    const picker = screen.getByLabelText('Pick from the list (optional)');
    expect(picker).toHaveAttribute('aria-invalid', 'true');
    expect(picker.getAttribute('aria-describedby')).toContain(error.id);
    expect(error.id).not.toBe('');
  });
});
