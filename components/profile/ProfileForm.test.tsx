import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/__tests__/render-with-intl';
import type { PickerGroup } from '@/lib/kitchen/ingredient-picker';
import {
  emptyProfileValues,
  type ProfileFormState,
} from '@/lib/profile/profile-values';
import { ProfileForm } from './ProfileForm';

const replace = vi.hoisted(() => vi.fn());
vi.mock('@/i18n/navigation', () => ({ useRouter: () => ({ replace }) }));

const EGG = '0b9f5d7e-2d3a-4c36-9b1e-6f4a8c1d2e3f';
const groups: PickerGroup[] = [
  { category: 'dairy', items: [{ id: EGG, label: 'Egg' }] },
];

const answer = (changes: Partial<ProfileFormState>): ProfileFormState => ({
  attempt: 1,
  errors: {},
  saveFailed: false,
  saved: false,
  values: emptyProfileValues('en'),
  ...changes,
});

const renderForm = (action = vi.fn().mockResolvedValue(answer({}))) => {
  renderWithIntl(
    <ProfileForm
      initial={emptyProfileValues('en')}
      groups={groups}
      action={action}
    />
  );
  return action;
};

const submit = () =>
  userEvent.click(screen.getByRole('button', { name: 'Save profile' }));
const sent = (action: ReturnType<typeof vi.fn>) =>
  action.mock.calls[0][1] as FormData;

beforeEach(() => replace.mockReset());

describe('ProfileForm', () => {
  it('sends the ticks, choices, text and picked ingredients', async () => {
    const action = renderForm();

    await userEvent.click(screen.getByLabelText('Eggs'));
    await userEvent.click(screen.getByLabelText('Pescatarian'));
    await userEvent.type(
      screen.getByLabelText('People in your household'),
      '3'
    );
    await userEvent.selectOptions(
      screen.getByLabelText('Spice level'),
      'Medium'
    );
    await userEvent.selectOptions(
      screen.getByLabelText('Ingredients you like'),
      EGG
    );
    await submit();

    const data = sent(action);
    expect(data.getAll('allergies')).toEqual(['eggs']);
    expect(data.getAll('diets')).toEqual(['PescatarianDiet']);
    expect(data.get('householdSize')).toBe('3');
    expect(data.get('spiceLevel')).toBe('medium');
    expect(data.getAll('likedIngredientIds')).toEqual([EGG]);
  });

  it('adds an ingredient once and removes it again', async () => {
    renderForm();
    const picker = screen.getByLabelText('Ingredients you dislike');

    await userEvent.selectOptions(picker, EGG);
    await userEvent.selectOptions(picker, EGG);
    const list = screen.getByRole('list', { name: 'Ingredients you dislike' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);

    await userEvent.click(screen.getByRole('button', { name: 'Remove Egg' }));
    expect(
      screen.queryByRole('list', { name: 'Ingredients you dislike' })
    ).not.toBeInTheDocument();
  });

  it('keeps what was typed and explains a refused field', async () => {
    renderForm(
      vi.fn().mockResolvedValue(
        answer({
          errors: { householdSize: 'invalid', preferredMethods: 'conflict' },
          values: { ...emptyProfileValues('en'), householdSize: '99' },
        })
      )
    );

    await submit();

    expect(
      await screen.findByText('Enter a whole number from 1 to 50.')
    ).toBeInTheDocument();
    expect(screen.getByText(/opposite list/)).toBeInTheDocument();
    const field = screen.getByLabelText('People in your household');
    expect(field).toHaveValue('99');
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Nothing was saved');
  });

  it('marks the ticks of a refused group and links them to the error', async () => {
    renderForm(
      vi
        .fn()
        .mockResolvedValue(answer({ errors: { preferredMethods: 'conflict' } }))
    );

    await submit();
    await screen.findByText(/opposite list/);

    const group = screen.getByRole('group', {
      name: /methods you (like|prefer)/i,
    });
    for (const box of within(group).getAllByRole('checkbox')) {
      expect(box).toHaveAttribute('aria-invalid', 'true');
      expect(box).toHaveAccessibleDescription(/opposite list/);
    }
    expect(screen.getByLabelText('Eggs')).not.toHaveAttribute('aria-invalid');
  });

  it('locks the fields while saving, so no edit is lost', async () => {
    let finish: (state: ProfileFormState) => void = () => {};
    const action = renderForm(
      vi.fn(
        () =>
          new Promise<ProfileFormState>(resolve => {
            finish = resolve;
          })
      )
    );
    const household = () => screen.getByLabelText('People in your household');

    await userEvent.type(household(), '3');
    await submit();

    expect(household()).toBeDisabled();
    expect(screen.getByLabelText('Eggs')).toBeDisabled();
    expect(sent(action).get('householdSize')).toBe('3');

    await act(async () => finish(answer({ saved: true })));
    expect(household()).toBeEnabled();
  });

  it('says when saving failed', async () => {
    renderForm(vi.fn().mockResolvedValue(answer({ saveFailed: true })));

    await submit();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'could not be saved'
    );
  });

  it('confirms a save and stays on the same language', async () => {
    renderForm(vi.fn().mockResolvedValue(answer({ saved: true })));

    await submit();

    expect(await screen.findByRole('status')).toHaveTextContent('saved');
    expect(replace).not.toHaveBeenCalled();
  });

  it('opens the page in a newly saved language', async () => {
    renderForm(
      vi
        .fn()
        .mockResolvedValue(
          answer({ saved: true, values: emptyProfileValues('bg') })
        )
    );

    await submit();

    await vi.waitFor(() =>
      expect(replace).toHaveBeenCalledWith('/profile', { locale: 'bg' })
    );
  });
});
