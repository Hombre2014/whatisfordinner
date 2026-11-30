import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Home from '@/app/[locale]/page';
import { renderWithIntl } from './render-with-intl';

describe('Home page', () => {
  it('leads with the dinner question and the main action', () => {
    renderWithIntl(<Home />);

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'What can I have for dinner?',
      })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Find dinner' })).toHaveAttribute(
      'href',
      '/en/dinner'
    );
    expect(
      screen.getByRole('link', { name: 'Browse recipes' })
    ).toHaveAttribute('href', '/en/recipes');
  });

  it('links to the kitchen, recipes and friends areas', () => {
    renderWithIntl(<Home />);

    expect(screen.getByRole('link', { name: /Your kitchen/ })).toHaveAttribute(
      'href',
      '/en/kitchen'
    );
    expect(screen.getByRole('link', { name: /Your recipes/ })).toHaveAttribute(
      'href',
      '/en/recipes'
    );
    expect(
      screen.getByRole('link', { name: /Cook with friends/ })
    ).toHaveAttribute('href', '/en/friends');
  });

  it('speaks Bulgarian and keeps the /bg prefix in its links', () => {
    renderWithIntl(<Home />, 'bg');

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Какво да сготвя за вечеря?',
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Потърси нещо за вечеря' })
    ).toHaveAttribute('href', '/bg/dinner');
  });
});
