import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderWithIntl } from '@/__tests__/render-with-intl';
import { MAX_SCALED_SERVINGS } from '@/lib/recipes/scale-ingredient';
import { RecipeIngredients } from './RecipeIngredients';

const items = [
  { key: 'a', text: '2 cups flour' },
  { key: 'b', text: '1/2 tsp salt' },
  { key: 'c', text: 'Pepper to taste' },
];

const lines = () =>
  within(screen.getByRole('list'))
    .getAllByRole('listitem')
    .map(item => item.textContent);

const fewer = () => screen.getByRole('button', { name: 'Fewer servings' });
const more = () => screen.getByRole('button', { name: 'More servings' });

describe('RecipeIngredients', () => {
  it('shows the lines as written and the servings of the recipe', () => {
    renderWithIntl(<RecipeIngredients items={items} baseServings={4} />);

    expect(lines()).toEqual([
      '2 cups flour',
      '1/2 tsp salt',
      'Pepper to taste',
    ]);
    const group = screen.getByRole('group', { name: 'Servings' });
    expect(within(group).getByText('4 servings')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Back to 4' })
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Other lines stay/)).not.toBeInTheDocument();
  });

  it('scales the amounts as the servings change', async () => {
    const user = userEvent.setup();
    renderWithIntl(<RecipeIngredients items={items} baseServings={4} />);

    await user.click(more());
    await user.click(more());
    await user.click(more());
    await user.click(more());

    expect(screen.getByText('8 servings')).toBeInTheDocument();
    expect(lines()).toEqual(['4 cups flour', '1 tsp salt', 'Pepper to taste']);

    await user.click(fewer());
    expect(screen.getByText('7 servings')).toBeInTheDocument();
    expect(lines()[0]).toBe('3 ½ cups flour');
  });

  it('explains that lines without an amount are not scaled', async () => {
    const user = userEvent.setup();
    renderWithIntl(<RecipeIngredients items={items} baseServings={4} />);

    await user.click(more());

    expect(
      screen.getByText(
        'Amounts are scaled where a line starts with one. Other lines stay as written.'
      )
    ).toBeInTheDocument();
  });

  it('gives no explanation when every line can be scaled', async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <RecipeIngredients items={items.slice(0, 2)} baseServings={4} />
    );

    await user.click(more());

    expect(screen.queryByText(/Other lines stay/)).not.toBeInTheDocument();
  });

  it('goes back to the original with the reset button', async () => {
    const user = userEvent.setup();
    renderWithIntl(<RecipeIngredients items={items} baseServings={4} />);

    await user.click(more());
    await user.click(screen.getByRole('button', { name: 'Back to 4' }));

    expect(screen.getByText('4 servings')).toBeInTheDocument();
    expect(lines()[0]).toBe('2 cups flour');
    expect(
      screen.queryByRole('button', { name: 'Back to 4' })
    ).not.toBeInTheDocument();
  });

  it('does not go below one serving', async () => {
    const user = userEvent.setup();
    renderWithIntl(<RecipeIngredients items={items} baseServings={2} />);

    await user.click(fewer());

    expect(screen.getByText('1 serving')).toBeInTheDocument();
    expect(fewer()).toBeDisabled();
    expect(lines()[0]).toBe('1 cups flour');
  });

  it('does not go above the most servings', async () => {
    renderWithIntl(
      <RecipeIngredients items={items} baseServings={MAX_SCALED_SERVINGS} />
    );

    expect(more()).toBeDisabled();
    expect(fewer()).toBeEnabled();
  });

  it('shows only the list when the recipe has no servings', () => {
    renderWithIntl(<RecipeIngredients items={items} baseServings={null} />);

    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    expect(lines()).toEqual([
      '2 cups flour',
      '1/2 tsp salt',
      'Pepper to taste',
    ]);
  });

  it('uses the decimal mark and the texts of the page language', async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <RecipeIngredients
        items={[{ key: 'a', text: '1,5 кг картофи' }]}
        baseServings={2}
      />,
      'bg'
    );

    expect(screen.getByRole('group', { name: 'Порции' })).toBeInTheDocument();
    expect(screen.getByText('2 порции')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Повече порции' }));
    await user.click(screen.getByRole('button', { name: 'Повече порции' }));

    expect(screen.getByText('4 порции')).toBeInTheDocument();
    expect(lines()).toEqual(['3 кг картофи']);
    expect(
      screen.getByRole('button', { name: 'Обратно към 2' })
    ).toBeInTheDocument();
  });
});
