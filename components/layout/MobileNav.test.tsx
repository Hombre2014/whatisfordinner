import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { usePathname } from 'next/navigation';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/__tests__/render-with-intl';
import { MobileNav } from './MobileNav';

vi.mock('next/navigation', async importOriginal => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: vi.fn(),
}));

describe('MobileNav', () => {
  beforeEach(() => {
    vi.mocked(usePathname).mockReturnValue('/en');
  });

  it('keeps the menu closed until the button is pressed', () => {
    renderWithIntl(<MobileNav />);

    expect(screen.getByRole('button', { name: 'Open menu' })).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens a menu with all navigation links', async () => {
    renderWithIntl(<MobileNav />);

    await userEvent.click(screen.getByRole('button', { name: 'Open menu' }));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'My Kitchen' })).toBeVisible();
  });

  it('closes the menu after a link is chosen', async () => {
    renderWithIntl(<MobileNav />);
    await userEvent.click(screen.getByRole('button', { name: 'Open menu' }));

    await userEvent.click(await screen.findByRole('link', { name: 'Help' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it.each([
    ['en', 'Open menu', 'Close menu'],
    ['bg', 'Отвори менюто', 'Затвори менюто'],
  ] as const)(
    'closes with a single %s-labeled close button',
    async (locale, openName, closeName) => {
      renderWithIntl(<MobileNav />, locale);
      await userEvent.click(screen.getByRole('button', { name: openName }));

      const close = await screen.findByRole('button', { name: closeName });
      expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();

      await userEvent.click(close);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    }
  );

  it('labels the button in Bulgarian', () => {
    renderWithIntl(<MobileNav />, 'bg');

    expect(screen.getByRole('button', { name: 'Отвори менюто' })).toBeVisible();
  });
});
