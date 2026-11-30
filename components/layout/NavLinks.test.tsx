import { screen } from '@testing-library/react';
import { usePathname } from 'next/navigation';
import { describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/__tests__/render-with-intl';
import { NavLinks } from './NavLinks';

vi.mock('next/navigation', async importOriginal => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: vi.fn(),
}));

describe('NavLinks', () => {
  it('highlights the link for the current path, ignoring the locale prefix', () => {
    vi.mocked(usePathname).mockReturnValue('/en/recipes/7');
    renderWithIntl(<NavLinks />);

    expect(screen.getByRole('link', { name: 'Recipes' })).toHaveAttribute(
      'aria-current',
      'page'
    );
  });

  it('highlights Home on the locale root', () => {
    vi.mocked(usePathname).mockReturnValue('/bg');
    renderWithIntl(<NavLinks />, 'bg');

    expect(screen.getByRole('link', { name: 'Начало' })).toHaveAttribute(
      'aria-current',
      'page'
    );
  });
});
