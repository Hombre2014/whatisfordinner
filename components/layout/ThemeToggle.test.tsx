import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useTheme } from 'next-themes';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/__tests__/render-with-intl';
import { ThemeToggle } from './ThemeToggle';

vi.mock('next-themes', () => ({ useTheme: vi.fn() }));

const mockTheme = (resolvedTheme: 'light' | 'dark', setTheme: () => void) =>
  vi.mocked(useTheme).mockReturnValue({
    resolvedTheme,
    setTheme,
  } as unknown as ReturnType<typeof useTheme>);

describe('ThemeToggle', () => {
  const setTheme = vi.fn();

  beforeEach(() => {
    setTheme.mockClear();
  });

  it('switches to dark mode when the theme is light', async () => {
    mockTheme('light', setTheme);
    renderWithIntl(<ThemeToggle />);

    await userEvent.click(
      screen.getByRole('button', { name: 'Toggle color theme' })
    );

    expect(setTheme).toHaveBeenCalledWith('dark');
  });

  it('switches to light mode when the theme is dark', async () => {
    mockTheme('dark', setTheme);
    renderWithIntl(<ThemeToggle />);

    await userEvent.click(
      screen.getByRole('button', { name: 'Toggle color theme' })
    );

    expect(setTheme).toHaveBeenCalledWith('light');
  });

  it('labels the button in Bulgarian', () => {
    mockTheme('light', setTheme);
    renderWithIntl(<ThemeToggle />, 'bg');

    expect(
      screen.getByRole('button', { name: 'Смени цветовата тема' })
    ).toBeInTheDocument();
  });
});
