import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/__tests__/render-with-intl';
import ProfileError from './error';

describe('ProfileError', () => {
  it('explains the failure and retries on request', async () => {
    const retry = vi.fn();
    renderWithIntl(<ProfileError retry={retry} />);

    expect(screen.getByRole('alert')).toHaveTextContent('could not be loaded');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(retry).toHaveBeenCalledOnce();
  });
});
