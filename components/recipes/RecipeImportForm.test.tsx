import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { Activity } from 'react';
import { describe, expect, it, vi } from 'vitest';
import en from '@/messages/en.json';
import { renderWithIntl } from '@/__tests__/render-with-intl';
import {
  EMPTY_IMPORT_FORM_STATE,
  type ImportFormState,
} from '@/lib/recipes/import/import-form';
import { RecipeImportForm } from './RecipeImportForm';

const answer = (changes: Partial<ImportFormState>): ImportFormState => ({
  ...EMPTY_IMPORT_FORM_STATE,
  attempt: 1,
  ...changes,
});

const renderForm = (
  action = vi.fn().mockResolvedValue(answer({})),
  locale: 'en' | 'bg' = 'en'
) => ({
  action,
  ...renderWithIntl(<RecipeImportForm action={action} />, locale),
});

describe('RecipeImportForm', () => {
  it('shows the heading, the link field and a folded paste section', () => {
    renderForm();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Add from a link' })
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Link to the recipe page')).toHaveValue('');
    expect(
      screen.getByText(/paste the page’s html instead/i).closest('details')
    ).not.toHaveAttribute('open');
    expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute(
      'href',
      '/en/recipes'
    );
  });

  it('sends the link, the HTML and the page language', async () => {
    const user = userEvent.setup();
    const { action } = renderForm(undefined, 'bg');

    await user.type(
      screen.getByLabelText('Връзка към страницата с рецептата'),
      'https://example.com/soup'
    );
    await user.click(
      screen.getByRole('button', { name: 'Импортирай рецептата' })
    );

    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    const data = action.mock.calls[0][1] as FormData;
    expect(data.get('url')).toBe('https://example.com/soup');
    expect(data.get('html')).toBe('');
    expect(data.get('locale')).toBe('bg');
  });

  it('sends pasted HTML', async () => {
    const user = userEvent.setup();
    const { action } = renderForm();

    await user.click(screen.getByText(/paste the page’s html instead/i));
    await user.click(screen.getByLabelText('Page HTML'));
    await user.paste('<html>x</html>');
    await user.click(screen.getByRole('button', { name: 'Import recipe' }));

    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    expect((action.mock.calls[0][1] as FormData).get('html')).toBe(
      '<html>x</html>'
    );
  });

  it('locks the form and says so while importing', async () => {
    const user = userEvent.setup();
    let finish: (state: ImportFormState) => void = () => undefined;
    const action = vi.fn(
      () => new Promise<ImportFormState>(resolve => (finish = resolve))
    );
    renderForm(action);

    await user.click(screen.getByRole('button', { name: 'Import recipe' }));

    expect(
      await screen.findByRole('button', { name: 'Importing…' })
    ).toBeDisabled();
    expect(screen.getByLabelText('Link to the recipe page')).toBeDisabled();

    // Finished before the test ends, so nothing is left pending.
    finish(answer({}));
    expect(
      await screen.findByRole('button', { name: 'Import recipe' })
    ).toBeEnabled();
  });

  it.each([
    ['urlRequired', 'Please enter the link to a recipe page.'],
    [
      'invalidUrl',
      'This is not a valid web link. It must start with http:// or https://.',
    ],
  ] as const)('shows %s next to the link field', async (error, message) => {
    const user = userEvent.setup();
    renderForm(vi.fn().mockResolvedValue(answer({ error, url: 'oops' })));

    await user.click(screen.getByRole('button', { name: 'Import recipe' }));

    // The fields are rebuilt when the answer arrives, so wait for its error
    // before looking the field up.
    await screen.findByRole('alert');
    const field = screen.getByLabelText('Link to the recipe page');
    expect(field).toHaveValue('oops');
    expect(field).toHaveAccessibleDescription(expect.stringContaining(message));
    expect(field).toBeInvalid();
    expect(screen.getAllByRole('alert')).toHaveLength(1);
  });

  it.each([
    ['unreachable', 'The page could not be opened.'],
    ['timeout', 'The page took too long to answer.'],
    ['refused', 'The site did not give us the page.'],
    ['noRecipe', 'No recipe was found on this page.'],
    ['invalidRecipe', 'A recipe was found, but'],
  ] as const)(
    'shows %s and opens the paste section',
    async (error, message) => {
      const user = userEvent.setup();
      renderForm(
        vi
          .fn()
          .mockResolvedValue(answer({ error, url: 'https://example.com/x' }))
      );

      await user.click(screen.getByRole('button', { name: 'Import recipe' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(
        screen.getByLabelText('Page HTML').closest('details')
      ).toHaveAttribute('open');
    }
  );

  it.each([
    ['notHtml', 'This link is not a web page.'],
    ['tooLarge', 'This page is too large to import.'],
    ['saveFailed', 'The recipe could not be saved. Please try again.'],
  ] as const)(
    'shows %s without opening the paste section',
    async (error, message) => {
      const user = userEvent.setup();
      renderForm(vi.fn().mockResolvedValue(answer({ error })));

      await user.click(screen.getByRole('button', { name: 'Import recipe' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(
        screen
          .getByLabelText('Page HTML', { selector: 'textarea' })
          .closest('details')
      ).not.toHaveAttribute('open');
    }
  );

  it('clears the link error as soon as the user edits the field', async () => {
    const user = userEvent.setup();
    renderForm(
      vi.fn().mockResolvedValue(answer({ error: 'invalidUrl', url: 'oops' }))
    );
    await user.click(screen.getByRole('button', { name: 'Import recipe' }));
    // The fields are rebuilt when the answer arrives, so wait for its error
    // before looking the field up.
    await screen.findByRole('alert');
    const field = screen.getByLabelText('Link to the recipe page');
    expect(field).toHaveAttribute('aria-invalid', 'true');

    await user.type(field, 'x');

    expect(field).not.toHaveAttribute('aria-invalid');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('clears a form error while the retry runs and shows the next answer', async () => {
    const user = userEvent.setup();
    let finish: (state: ImportFormState) => void = () => {};
    const action = vi
      .fn()
      .mockResolvedValueOnce(answer({ error: 'noRecipe', url: 'https://a.b/' }))
      .mockImplementationOnce(
        () =>
          new Promise<ImportFormState>(resolve => {
            finish = resolve;
          })
      );
    renderForm(action);
    await user.click(screen.getByRole('button', { name: 'Import recipe' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No recipe was found on this page.'
    );

    await user.click(screen.getByRole('button', { name: 'Import recipe' }));

    await waitFor(() =>
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    );
    // The paste section does not fold shut while the retry runs.
    expect(
      screen.getByText(/paste the page’s html instead/i).closest('details')
    ).toHaveAttribute('open');

    finish(answer({ error: 'timeout', attempt: 2, url: 'https://a.b/' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The page took too long to answer.'
    );
  });

  it('links to the recipe the user already has', async () => {
    const user = userEvent.setup();
    renderForm(
      vi
        .fn()
        .mockResolvedValue(answer({ error: 'duplicate', duplicateId: 'r-9' }))
    );

    await user.click(screen.getByRole('button', { name: 'Import recipe' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You already have a recipe from this page.'
    );
    expect(
      screen.getByRole('link', { name: 'Open that recipe' })
    ).toHaveAttribute('href', '/en/recipes/r-9');
  });

  it('shows too-large pasted HTML next to the paste field and keeps the text', async () => {
    const user = userEvent.setup();
    renderForm(vi.fn().mockResolvedValue(answer({ error: 'tooLarge' })));

    await user.click(screen.getByText(/paste the page’s html instead/i));
    await user.click(screen.getByLabelText('Page HTML'));
    await user.paste('<html>big</html>');
    await user.click(screen.getByRole('button', { name: 'Import recipe' }));

    // The text comes from the form itself: the server does not send it back.
    await screen.findByRole('alert');
    const field = screen.getByLabelText('Page HTML');
    expect(field).toBeInvalid();
    expect(field).toHaveValue('<html>big</html>');
    expect(field.closest('details')).toHaveAttribute('open');
    expect(screen.getAllByRole('alert')).toHaveLength(1);
  });

  it('keeps the paste section open when the user clears its text', async () => {
    const user = userEvent.setup();
    renderForm();
    const details = screen
      .getByText(/paste the page’s html instead/i)
      .closest('details');
    expect(details).not.toHaveAttribute('open');

    await user.click(screen.getByText(/paste the page’s html instead/i));
    const field = screen.getByLabelText('Page HTML');
    await user.type(field, 'a');
    expect(details).toHaveAttribute('open');
    await user.clear(field);

    expect(field).toHaveValue('');
    expect(details).toHaveAttribute('open');
  });

  it('keeps the section open after an error opened it and the user edits the link', async () => {
    const user = userEvent.setup();
    renderForm(vi.fn().mockResolvedValue(answer({ error: 'noRecipe' })));
    await user.click(screen.getByRole('button', { name: 'Import recipe' }));
    await screen.findByRole('alert');
    const details = screen
      .getByText(/paste the page’s html instead/i)
      .closest('details');
    expect(details).toHaveAttribute('open');

    await user.type(screen.getByLabelText('Link to the recipe page'), 'x');

    expect(details).toHaveAttribute('open');
  });

  it('shows a too-large page from a link as a plain error, not on the paste field', async () => {
    const user = userEvent.setup();
    renderForm(vi.fn().mockResolvedValue(answer({ error: 'tooLarge' })));

    await user.click(screen.getByRole('button', { name: 'Import recipe' }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByLabelText('Page HTML')).not.toBeInvalid();
  });

  it('keeps the pasted HTML after an error, and does not send it back with the next request', async () => {
    const user = userEvent.setup();
    const action = vi.fn().mockResolvedValue(answer({ error: 'noRecipe' }));
    renderForm(action);

    await user.click(screen.getByText(/paste the page’s html instead/i));
    await user.click(screen.getByLabelText('Page HTML'));
    await user.paste('<html>pasted</html>');
    await user.click(screen.getByRole('button', { name: 'Import recipe' }));
    await screen.findByRole('alert');
    await user.click(screen.getByRole('button', { name: 'Import recipe' }));

    expect(screen.getByLabelText('Page HTML')).toHaveValue(
      '<html>pasted</html>'
    );
    expect(action).toHaveBeenCalledTimes(2);
    // The state the server returned (the first argument of the second call)
    // carries no copy of the page.
    expect(JSON.stringify(action.mock.calls[1][0])).not.toContain('pasted');
  });

  it('shows the link placeholder in the page language', () => {
    renderForm(undefined, 'bg');
    expect(
      screen.getByLabelText('Връзка към страницата с рецептата')
    ).toHaveAttribute('placeholder', 'https://');
  });

  it('starts fresh when the page is hidden and shown again', async () => {
    const user = userEvent.setup();
    const action = vi.fn().mockResolvedValue(answer({ error: 'duplicate' }));
    const Page = ({ hidden }: { hidden: boolean }) => (
      <Activity mode={hidden ? 'hidden' : 'visible'}>
        <RecipeImportForm action={action} />
      </Activity>
    );
    const { rerender } = renderWithIntl(<Page hidden={false} />);

    await user.type(
      screen.getByLabelText('Link to the recipe page'),
      'https://example.com/r'
    );
    await user.click(screen.getByRole('button', { name: 'Import recipe' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();

    // Leaving the page hides it; coming back shows the same tree again.
    rerender(
      <NextIntlClientProvider locale="en" messages={en}>
        <Page hidden />
      </NextIntlClientProvider>
    );
    rerender(
      <NextIntlClientProvider locale="en" messages={en}>
        <Page hidden={false} />
      </NextIntlClientProvider>
    );

    await waitFor(() =>
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    );
    expect(screen.getByLabelText('Link to the recipe page')).toHaveValue('');
  });
});
