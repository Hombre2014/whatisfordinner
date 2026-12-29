// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_PROFILE_FORM_STATE } from '@/lib/profile/profile-values';

const mocks = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  requireCurrentUser: vi.fn(),
  saveProfileForm: vi.fn(),
}));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('@/lib/users/require-user', () => ({
  requireCurrentUser: mocks.requireCurrentUser,
}));
vi.mock('@/lib/profile/profile-save', () => ({
  saveProfileForm: mocks.saveProfileForm,
}));

const { saveProfileAction } = await import('./actions');

const form = new FormData();
form.set('locale', 'bg');
const run = () => saveProfileAction(EMPTY_PROFILE_FORM_STATE, form);

beforeEach(() => {
  vi.resetAllMocks();
  mocks.requireCurrentUser.mockResolvedValue({ id: 'user-1' });
});

describe('saveProfileAction', () => {
  it('saves for the signed-in user and refreshes the page', async () => {
    mocks.saveProfileForm.mockResolvedValue({ saved: true });

    await run();

    expect(mocks.saveProfileForm).toHaveBeenCalledWith(
      'user-1',
      form,
      EMPTY_PROFILE_FORM_STATE
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/bg/profile');
  });

  it('refreshes nothing when nothing was saved', async () => {
    mocks.saveProfileForm.mockResolvedValue({ saved: false });

    await run();

    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it('saves nothing without a user', async () => {
    mocks.requireCurrentUser.mockRejectedValue(new Error('signed out'));

    await expect(run()).rejects.toThrow('signed out');
    expect(mocks.saveProfileForm).not.toHaveBeenCalled();
  });
});
