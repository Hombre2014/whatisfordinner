import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/__tests__/render-with-intl';
import type { PickerGroup } from '@/lib/kitchen/ingredient-picker';
import { KitchenItems, type KitchenItemView } from './KitchenItems';

const GROUPS: PickerGroup[] = [];

const milk: KitchenItemView = {
  id: 'milk',
  location: 'fridge',
  name: 'Milk',
  ingredientId: null,
  quantity: 1.5,
  unit: 'l',
  expiresOn: '2026-12-30',
  expiry: 'ok',
};
const eggs: KitchenItemView = {
  ...milk,
  id: 'eggs',
  name: 'Eggs',
  quantity: null,
  unit: null,
  expiresOn: '2026-12-01',
  expiry: 'expired',
};

const lookup = vi.fn();

const renderItems = (items: KitchenItemView[]) =>
  renderWithIntl(
    <KitchenItems
      location="fridge"
      items={items}
      groups={GROUPS}
      saveAction={vi.fn()}
      deleteAction={vi.fn()}
      lookupAction={lookup}
    />
  );

describe('KitchenItems', () => {
  it('shows each item with its amount and its expiry', () => {
    renderItems([milk, eggs]);

    expect(screen.getByText('Milk')).toBeInTheDocument();
    expect(screen.getByText('1.5 l')).toBeInTheDocument();
    expect(screen.getByText(/Use by .*2026/)).toBeInTheDocument();
    expect(screen.getByText(/Expired on .*2026/)).toBeInTheDocument();
  });

  it('says so when a place is empty', () => {
    renderItems([]);

    expect(screen.getByText('Nothing here yet')).toBeInTheDocument();
  });

  it('opens the add form and closes it again', async () => {
    renderItems([]);

    await userEvent.click(screen.getByRole('button', { name: 'Add item' }));
    expect(
      screen.getByRole('heading', { name: 'Add an item' })
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(
      screen.queryByRole('heading', { name: 'Add an item' })
    ).not.toBeInTheDocument();
  });

  it.each([
    [
      {
        status: 'found',
        prefill: {
          name: 'Nutella',
          quantity: 400,
          unit: 'g',
          ingredientId: null,
        },
      },
      /Filled in from Open Food Facts/,
      'Nutella',
    ],
    [{ status: 'notFound' }, /No product was found for 96385074/, ''],
  ])('opens the form after a scan', async (result, notice, name) => {
    lookup.mockResolvedValue({ ...result, barcode: '96385074' });
    const { container } = renderItems([]);

    await userEvent.click(screen.getByRole('button', { name: 'Scan barcode' }));
    await userEvent.type(screen.getByLabelText(/type the number/), '96385074');
    await userEvent.click(screen.getByRole('button', { name: 'Look up' }));

    expect(await screen.findByRole('status')).toHaveTextContent(notice);
    expect(screen.getByLabelText('Name')).toHaveValue(name);
    expect(container.querySelector('input[name="barcode"]')).toHaveValue(
      '96385074'
    );
  });

  it('closes the scanner without adding', async () => {
    renderItems([]);

    await userEvent.click(screen.getByRole('button', { name: 'Scan barcode' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(
      screen.getByRole('button', { name: 'Scan barcode' })
    ).toBeInTheDocument();
  });

  it('opens the edit form for one item', async () => {
    renderItems([milk, eggs]);

    const [editMilk] = screen.getAllByRole('button', { name: 'Edit' });
    await userEvent.click(editMilk);

    expect(
      screen.getByRole('heading', { name: 'Edit item' })
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue('Milk');
  });

  it('says why an item could not be removed', async () => {
    const deleteAction = vi
      .fn()
      .mockResolvedValue({ ok: false, error: 'deleteFailed' });
    renderWithIntl(
      <KitchenItems
        location="fridge"
        items={[milk]}
        groups={GROUPS}
        saveAction={vi.fn()}
        deleteAction={deleteAction}
        lookupAction={vi.fn()}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The item could not be removed.'
    );
    expect((deleteAction.mock.calls[0][1] as FormData).get('id')).toBe('milk');
  });

  it('offers to remove each item', () => {
    renderItems([milk]);

    expect(screen.getByRole('button', { name: 'Remove' })).toBeInTheDocument();
  });
});
