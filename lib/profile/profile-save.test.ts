// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_PROFILE_FORM_STATE } from './profile-values';

const store = vi.hoisted(() => ({ saveProfile: vi.fn() }));
vi.mock('./profile-store', () => store);

const { saveProfileForm } = await import('./profile-save');

const save = (fields: Record<string, string> = {}) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return saveProfileForm('user-1', data, EMPTY_PROFILE_FORM_STATE);
};

beforeEach(() => vi.resetAllMocks());

describe('saveProfileForm', () => {
  it('saves for the signed-in user and returns what was sent', async () => {
    const state = await save({ householdSize: '3' });

    expect(state).toMatchObject({
      attempt: 1,
      saved: true,
      values: { householdSize: '3' },
    });
    expect(store.saveProfile).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({ householdSize: 3 })
    );
  });

  it('saves nothing when a field is wrong', async () => {
    const state = await save({ householdSize: 'many' });

    expect(state).toMatchObject({
      saved: false,
      errors: { householdSize: 'invalid' },
      values: { householdSize: 'many' },
    });
    expect(store.saveProfile).not.toHaveBeenCalled();
  });

  it('saves nothing when a field is a file', async () => {
    const data = new FormData();
    data.set('householdSize', new File(['4'], 'size.txt'));

    await expect(
      saveProfileForm('user-1', data, EMPTY_PROFILE_FORM_STATE)
    ).resolves.toMatchObject({
      saved: false,
      errors: { householdSize: 'invalid' },
    });
    expect(store.saveProfile).not.toHaveBeenCalled();
  });

  it('says so when the database fails', async () => {
    store.saveProfile.mockRejectedValue(new Error('down'));

    await expect(save()).resolves.toMatchObject({
      saved: false,
      saveFailed: true,
    });
  });
});
