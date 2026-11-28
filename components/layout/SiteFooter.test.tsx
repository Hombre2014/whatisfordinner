import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithIntl } from '@/__tests__/render-with-intl';
import { SiteFooter } from './SiteFooter';

describe('SiteFooter', () => {
  it('renders a contentinfo landmark with the app description', () => {
    renderWithIntl(<SiteFooter />);

    expect(screen.getByRole('contentinfo')).toHaveTextContent(
      'a recipe app for friends and family'
    );
  });

  it('describes the app in Bulgarian', () => {
    renderWithIntl(<SiteFooter />, 'bg');

    expect(screen.getByRole('contentinfo')).toHaveTextContent(
      'приложение за рецепти за семейството и приятели'
    );
  });
});
