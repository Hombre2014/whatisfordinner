import { screen } from '@testing-library/react';
import { usePathname } from 'next/navigation';
import { describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/__tests__/render-with-intl';
import { SiteHeader } from './SiteHeader';

vi.mock('next/navigation', async importOriginal => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: vi.fn(),
  // The language switcher in the header needs a router.
  useRouter: () => ({ replace: vi.fn() }),
}));

describe('SiteHeader', () => {
  it('shows the logo as a link to the localized home page', () => {
    vi.mocked(usePathname).mockReturnValue('/en');
    renderWithIntl(<SiteHeader />);

    expect(
      screen.getByRole('link', { name: 'WhatIsForDinner' })
    ).toHaveAttribute('href', '/en');
  });

  it('has a main navigation with the current page marked', () => {
    vi.mocked(usePathname).mockReturnValue('/en/friends');
    renderWithIntl(<SiteHeader />);

    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(nav).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Friends' })).toHaveAttribute(
      'aria-current',
      'page'
    );
  });

  it('offers the language switcher, theme toggle and mobile menu button', () => {
    vi.mocked(usePathname).mockReturnValue('/en');
    renderWithIntl(<SiteHeader />);

    expect(
      screen.getByRole('button', { name: 'Change language' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Toggle color theme' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Open menu' })
    ).toBeInTheDocument();
  });
});
