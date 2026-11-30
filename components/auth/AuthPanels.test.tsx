import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/__tests__/render-with-intl';
import { SignInPanel } from './SignInPanel';
import { SignUpPanel } from './SignUpPanel';

// Show the props the panels pass, so the URLs can be checked.
vi.mock('@clerk/nextjs', () => ({
  SignIn: (props: Record<string, string>) => (
    <div data-testid="sign-in" data-props={JSON.stringify(props)} />
  ),
  SignUp: (props: Record<string, string>) => (
    <div data-testid="sign-up" data-props={JSON.stringify(props)} />
  ),
}));

const propsOf = (testId: string) =>
  JSON.parse(screen.getByTestId(testId).dataset.props ?? '{}');

describe('SignInPanel', () => {
  it.each(['en', 'bg'] as const)('uses %s URLs', locale => {
    renderWithIntl(<SignInPanel />, locale);

    expect(propsOf('sign-in')).toEqual({
      path: `/${locale}/sign-in`,
      signUpUrl: `/${locale}/sign-up`,
      fallbackRedirectUrl: `/${locale}`,
    });
  });
});

describe('SignUpPanel', () => {
  it.each(['en', 'bg'] as const)('uses %s URLs', locale => {
    renderWithIntl(<SignUpPanel />, locale);

    expect(propsOf('sign-up')).toEqual({
      path: `/${locale}/sign-up`,
      signInUrl: `/${locale}/sign-in`,
      fallbackRedirectUrl: `/${locale}`,
    });
  });
});
