import { screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/__tests__/render-with-intl';
import { AuthControls } from './AuthControls';

const state = vi.hoisted(() => ({ signedIn: false }));

vi.mock('@clerk/nextjs', () => ({
  Show: ({
    when,
    children,
  }: {
    when: 'signed-in' | 'signed-out';
    children: ReactNode;
  }) => ((when === 'signed-in') === state.signedIn ? <>{children}</> : null),
  UserButton: () => <button type="button">Account menu</button>,
}));

describe('AuthControls', () => {
  beforeEach(() => {
    state.signedIn = false;
  });

  it('offers sign in and sign up to a visitor, in the current language', () => {
    renderWithIntl(<AuthControls />);

    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
      'href',
      '/en/sign-in'
    );
    expect(screen.getByRole('link', { name: 'Sign up' })).toHaveAttribute(
      'href',
      '/en/sign-up'
    );
    expect(screen.queryByRole('button', { name: 'Account menu' })).toBeNull();
  });

  it('shows the Bulgarian labels and links', () => {
    renderWithIntl(<AuthControls />, 'bg');

    expect(screen.getByRole('link', { name: 'Вход' })).toHaveAttribute(
      'href',
      '/bg/sign-in'
    );
    expect(screen.getByRole('link', { name: 'Регистрация' })).toHaveAttribute(
      'href',
      '/bg/sign-up'
    );
  });

  it('shows only the user menu when signed in', () => {
    state.signedIn = true;
    renderWithIntl(<AuthControls />);

    expect(
      screen.getByRole('button', { name: 'Account menu' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Sign in' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Sign up' })).toBeNull();
  });
});
