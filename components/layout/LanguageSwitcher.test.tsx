import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/__tests__/render-with-intl';
import { LanguageSwitcher } from './LanguageSwitcher';

const replace = vi.fn();

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ replace }),
  usePathname: () => '/recipes',
}));

const openMenu = () =>
  userEvent.click(screen.getByRole('button', { name: 'Change language' }));

describe('LanguageSwitcher', () => {
  beforeEach(() => {
    replace.mockClear();
  });

  it('lists both languages by their own names and marks the current one', async () => {
    renderWithIntl(<LanguageSwitcher />);
    await openMenu();

    expect(
      await screen.findByRole('menuitemradio', { name: 'English' })
    ).toBeChecked();
    expect(
      screen.getByRole('menuitemradio', { name: 'Български' })
    ).not.toBeChecked();
  });

  it('switches to Bulgarian on the same page', async () => {
    renderWithIntl(<LanguageSwitcher />);
    await openMenu();

    await userEvent.click(
      await screen.findByRole('menuitemradio', { name: 'Български' })
    );

    expect(replace).toHaveBeenCalledWith('/recipes', { locale: 'bg' });
  });

  it('does nothing when the current language is chosen again', async () => {
    renderWithIntl(<LanguageSwitcher />);
    await openMenu();

    await userEvent.click(
      await screen.findByRole('menuitemradio', { name: 'English' })
    );

    expect(replace).not.toHaveBeenCalled();
  });

  it('labels the button in Bulgarian', () => {
    renderWithIntl(<LanguageSwitcher />, 'bg');

    expect(
      screen.getByRole('button', { name: 'Смени езика' })
    ).toBeInTheDocument();
  });
});
