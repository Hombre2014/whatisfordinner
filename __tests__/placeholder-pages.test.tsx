import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import DinnerPage from '@/app/[locale]/dinner/page';
import FriendsPage from '@/app/[locale]/friends/page';
import HelpPage from '@/app/[locale]/help/page';
import KitchenPage from '@/app/[locale]/kitchen/page';
import RecipesPage from '@/app/[locale]/recipes/page';
import { renderWithIntl } from './render-with-intl';

describe('Placeholder pages', () => {
  it.each([
    ['Recipes', RecipesPage],
    ['My Kitchen', KitchenPage],
    ['Friends', FriendsPage],
    ['Help', HelpPage],
    ['What can I have for dinner?', DinnerPage],
  ])('%s shows its heading and a coming-soon note', (heading, Page) => {
    renderWithIntl(<Page />);

    expect(
      screen.getByRole('heading', { level: 1, name: heading })
    ).toBeInTheDocument();
    expect(screen.getByText('Coming soon')).toBeInTheDocument();
  });

  it('shows the Bulgarian texts when the locale is bg', () => {
    renderWithIntl(<KitchenPage />, 'bg');

    expect(
      screen.getByRole('heading', { level: 1, name: 'Моята кухня' })
    ).toBeInTheDocument();
    expect(screen.getByText('Очаквайте скоро')).toBeInTheDocument();
  });
});
