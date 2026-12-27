import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { RecipeEquipmentFields } from './RecipeEquipmentFields';

const renderFields = () =>
  render(
    <form aria-label="recipe">
      <RecipeEquipmentFields
        legend="Needed"
        selected={['oven', 'blender']}
        labelFor={key => key}
      />
    </form>
  );

const sent = () =>
  new FormData(screen.getByRole<HTMLFormElement>('form')).getAll('equipment');

describe('RecipeEquipmentFields', () => {
  it('ticks the selected equipment and sends it with the form', () => {
    renderFields();

    expect(screen.getByRole('group', { name: 'Needed' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'oven' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'stove' })).not.toBeChecked();
    expect(sent()).toEqual(['oven', 'blender']);
  });

  it('sends nothing once every box is cleared', async () => {
    renderFields();

    await userEvent.click(screen.getByRole('checkbox', { name: 'oven' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'blender' }));

    expect(sent()).toEqual([]);
  });
});
