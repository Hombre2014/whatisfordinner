import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/__tests__/render-with-intl';
import { EquipmentList } from './EquipmentList';

const actions = () => ({
  save: vi.fn().mockResolvedValue({ ok: true }),
  add: vi.fn().mockResolvedValue({ attempt: 1, error: 'exists', name: 'Wok' }),
  remove: vi.fn().mockResolvedValue({ ok: false, error: 'notFound' }),
});

describe('EquipmentList', () => {
  it('ticks what the user has and saves the ticked items', async () => {
    const fake = actions();
    renderWithIntl(
      <EquipmentList keys={['oven']} custom={[]} actions={fake} />
    );
    expect(screen.getByRole('checkbox', { name: 'Oven' })).toBeChecked();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Blender' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Saved.');
    const sent = fake.save.mock.calls[0][1] as FormData;
    expect(sent.getAll('equipment')).toEqual(['oven', 'blender']);
  });

  it('keeps the ticked items when saving fails', async () => {
    const fake = actions();
    fake.save.mockResolvedValue({
      ok: false,
      error: 'saveFailed',
      keys: ['blender'],
    });
    renderWithIntl(
      <EquipmentList keys={['oven']} custom={[]} actions={fake} />
    );

    await userEvent.click(screen.getByRole('checkbox', { name: 'Oven' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Blender' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await screen.findByRole('alert');
    expect(screen.getByRole('checkbox', { name: 'Blender' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Oven' })).not.toBeChecked();
  });

  it('keeps the name and says why it was not added', async () => {
    renderWithIntl(<EquipmentList keys={[]} custom={[]} actions={actions()} />);

    await userEvent.type(screen.getByLabelText('Name'), 'Wok');
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You already have this item.'
    );
    expect(screen.getByLabelText('Name')).toHaveValue('Wok');
  });

  it('removes a named item and says why when it cannot', async () => {
    const fake = actions();
    renderWithIntl(
      <EquipmentList
        keys={[]}
        custom={[{ id: 'wok-id', name: 'Wok' }]}
        actions={fake}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: 'Remove Wok' }));

    await waitFor(() => expect(fake.remove).toHaveBeenCalled());
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This item is no longer in your kitchen.'
    );
  });
});
