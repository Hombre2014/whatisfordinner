// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeRecipeInput } from '@/__tests__/recipe-fixtures';
import { EMPTY_RECIPE_FORM_STATE } from '@/lib/recipes/recipe-form-state';

const mocks = vi.hoisted(() => ({
  requireCurrentUser: vi.fn(),
  updateRecipe: vi.fn(),
  ownsRecipe: vi.fn(),
  prepareRecipePhoto: vi.fn(),
  readRemovePhoto: vi.fn(),
  discardPhoto: vi.fn(),
  discardUnsavedPhoto: vi.fn(),
  revalidatePath: vi.fn(),
  redirect: vi.fn(),
  notFound: vi.fn(),
}));

vi.mock('@/lib/users/require-user', () => ({
  requireCurrentUser: mocks.requireCurrentUser,
}));
vi.mock('@/lib/recipes/recipe-store', () => ({
  updateRecipe: mocks.updateRecipe,
  ownsRecipe: mocks.ownsRecipe,
}));
vi.mock('@/lib/recipes/recipe-photo', () => ({
  prepareRecipePhoto: mocks.prepareRecipePhoto,
  readRemovePhoto: mocks.readRemovePhoto,
  discardPhoto: mocks.discardPhoto,
  discardUnsavedPhoto: mocks.discardUnsavedPhoto,
}));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('next/navigation', () => ({ notFound: mocks.notFound }));
vi.mock('@/i18n/navigation', () => ({ redirect: mocks.redirect }));

const { updateRecipeAction } = await import('./actions');

const recipeId = '0b9f5d7e-2d3a-4c36-9b1e-6f4a8c1d2e3f';

const formData = (fields: Record<string, string | string[]> = {}) => {
  const data = new FormData();
  const all: Record<string, string | string[]> = {
    name: 'Tomato soup',
    language: 'en',
    ingredients: ['4 tomatoes', '1 onion'],
    steps: ['Chop.', 'Simmer.'],
    prepMinutes: '10',
    cookMinutes: '20',
    servings: '4',
    locale: 'en',
    ...fields,
  };
  for (const [key, value] of Object.entries(all)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      data.append(key, item);
    }
  }
  return data;
};

describe('updateRecipeAction', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.requireCurrentUser.mockResolvedValue({ id: 'user-1' });
    mocks.updateRecipe.mockResolvedValue({ replacedImageId: null });
    mocks.ownsRecipe.mockResolvedValue(true);
    mocks.prepareRecipePhoto.mockResolvedValue({ ok: true, image: null });
    mocks.readRemovePhoto.mockReturnValue(false);
    mocks.discardPhoto.mockResolvedValue(undefined);
    mocks.discardUnsavedPhoto.mockResolvedValue(undefined);
    // Like the real ones, these do not return.
    mocks.redirect.mockImplementation(() => {
      throw new Error('NEXT_REDIRECT');
    });
    mocks.notFound.mockImplementation(() => {
      throw new Error('NEXT_NOT_FOUND');
    });
  });

  it('saves the changes for the signed-in user and opens the recipe', async () => {
    await expect(
      updateRecipeAction(
        recipeId,
        EMPTY_RECIPE_FORM_STATE,
        formData({ locale: 'bg' })
      )
    ).rejects.toThrow('NEXT_REDIRECT');

    expect(mocks.updateRecipe).toHaveBeenCalledWith(
      'user-1',
      recipeId,
      makeRecipeInput({ steps: ['Chop.', 'Simmer.'] }),
      { kind: 'keep' }
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/bg/recipes');
    expect(mocks.revalidatePath).toHaveBeenCalledWith(
      `/bg/recipes/${recipeId}`
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith(
      `/bg/recipes/${recipeId}/edit`
    );
    expect(mocks.redirect).toHaveBeenCalledWith({
      href: `/recipes/${recipeId}`,
      locale: 'bg',
    });
  });

  it('takes the owner from the session, never from the form', async () => {
    await expect(
      updateRecipeAction(
        recipeId,
        EMPTY_RECIPE_FORM_STATE,
        formData({ userId: 'someone-else', user_id: 'someone-else' })
      )
    ).rejects.toThrow('NEXT_REDIRECT');

    expect(mocks.updateRecipe.mock.calls[0][0]).toBe('user-1');
    expect(mocks.updateRecipe.mock.calls[0][2]).not.toHaveProperty('userId');
  });

  it('shows the not-found page for a recipe the user does not have', async () => {
    mocks.updateRecipe.mockResolvedValue(null);

    await expect(
      updateRecipeAction(recipeId, EMPTY_RECIPE_FORM_STATE, formData())
    ).rejects.toThrow('NEXT_NOT_FOUND');

    expect(mocks.revalidatePath).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it('answers a failed owner check like a failed save, and uploads nothing', async () => {
    mocks.ownsRecipe.mockRejectedValue(new Error('secret recipe text'));
    mocks.prepareRecipePhoto.mockResolvedValue({
      ok: true,
      image: { publicId: 'folder/new', url: 'https://x/new' },
    });

    const result = await updateRecipeAction(
      recipeId,
      { ...EMPTY_RECIPE_FORM_STATE, attempt: 1 },
      formData({ name: 'Soup' })
    );

    // The form is shown again with what was typed, not an error page.
    expect(result.formError).toBe('saveFailed');
    expect(result.values.name).toBe('Soup');
    expect(result.attempt).toBe(2);
    expect(mocks.notFound).not.toHaveBeenCalled();
    expect(mocks.prepareRecipePhoto).not.toHaveBeenCalled();
    expect(mocks.updateRecipe).not.toHaveBeenCalled();
    expect(mocks.discardPhoto).not.toHaveBeenCalled();
  });

  it('checks the owner before uploading anything for someone else', async () => {
    mocks.ownsRecipe.mockResolvedValue(false);

    await expect(
      updateRecipeAction(recipeId, EMPTY_RECIPE_FORM_STATE, formData())
    ).rejects.toThrow('NEXT_NOT_FOUND');

    expect(mocks.ownsRecipe).toHaveBeenCalledWith('user-1', recipeId);
    expect(mocks.prepareRecipePhoto).not.toHaveBeenCalled();
    expect(mocks.updateRecipe).not.toHaveBeenCalled();
    expect(mocks.discardPhoto).not.toHaveBeenCalled();
  });

  it.each(['not-a-uuid', '', '0b9f5d7e-2d3a-4c36-9b1e'])(
    'shows the not-found page for the id %j and never calls the store',
    async badId => {
      await expect(
        updateRecipeAction(badId, EMPTY_RECIPE_FORM_STATE, formData())
      ).rejects.toThrow('NEXT_NOT_FOUND');

      expect(mocks.updateRecipe).not.toHaveBeenCalled();
      expect(mocks.revalidatePath).not.toHaveBeenCalled();
      expect(mocks.redirect).not.toHaveBeenCalled();
    }
  );

  it('sends a visitor to sign in before anything else', async () => {
    mocks.requireCurrentUser.mockRejectedValue(new Error('NEXT_REDIRECT'));

    await expect(
      updateRecipeAction(recipeId, EMPTY_RECIPE_FORM_STATE, formData())
    ).rejects.toThrow('NEXT_REDIRECT');

    expect(mocks.updateRecipe).not.toHaveBeenCalled();
  });

  it('returns the field errors and the typed text, and saves nothing', async () => {
    const result = await updateRecipeAction(
      recipeId,
      { ...EMPTY_RECIPE_FORM_STATE, attempt: 2 },
      formData({ name: '', servings: '0' })
    );

    expect(result.errors).toEqual({ name: 'required', servings: 'invalid' });
    expect(result.values.ingredients).toEqual(['4 tomatoes', '1 onion']);
    expect(result.attempt).toBe(3);
    expect(mocks.updateRecipe).not.toHaveBeenCalled();
  });

  it('answers a failed save with a form error and logs nothing', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mocks.updateRecipe.mockRejectedValue(new Error('secret recipe text'));

    const result = await updateRecipeAction(
      recipeId,
      EMPTY_RECIPE_FORM_STATE,
      formData()
    );

    expect(result.formError).toBe('saveFailed');
    expect(result.values.name).toBe('Tomato soup');
    expect(log).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  describe('photo', () => {
    const image = {
      publicId: 'whatisfordinner/recipes/new',
      url: 'https://x/new',
    };

    const run = () =>
      expect(updateRecipeAction(recipeId, EMPTY_RECIPE_FORM_STATE, formData()));

    it('sets a newly chosen photo and deletes the one it replaces', async () => {
      mocks.prepareRecipePhoto.mockResolvedValue({ ok: true, image });
      mocks.updateRecipe.mockResolvedValue({ replacedImageId: 'old/photo' });

      await run().rejects.toThrow('NEXT_REDIRECT');

      expect(mocks.updateRecipe).toHaveBeenCalledWith(
        'user-1',
        recipeId,
        expect.anything(),
        { kind: 'set', ...image }
      );
      expect(mocks.discardPhoto).toHaveBeenCalledWith('old/photo');
    });

    it('removes the photo when asked, and deletes it after the save', async () => {
      mocks.readRemovePhoto.mockReturnValue(true);
      mocks.updateRecipe.mockResolvedValue({ replacedImageId: 'old/photo' });

      await run().rejects.toThrow('NEXT_REDIRECT');

      expect(mocks.updateRecipe.mock.calls[0][3]).toEqual({ kind: 'remove' });
      expect(mocks.discardPhoto).toHaveBeenCalledWith('old/photo');
    });

    it('prefers a new photo over "remove"', async () => {
      mocks.readRemovePhoto.mockReturnValue(true);
      mocks.prepareRecipePhoto.mockResolvedValue({ ok: true, image });

      await run().rejects.toThrow('NEXT_REDIRECT');

      expect(mocks.updateRecipe.mock.calls[0][3]).toEqual({
        kind: 'set',
        ...image,
      });
    });

    it('answers a photo error with a form error and saves nothing', async () => {
      mocks.prepareRecipePhoto.mockResolvedValue({
        ok: false,
        error: 'imageTooLarge',
      });

      const state = await updateRecipeAction(
        recipeId,
        EMPTY_RECIPE_FORM_STATE,
        formData()
      );

      expect(state.formError).toBe('imageTooLarge');
      expect(mocks.updateRecipe).not.toHaveBeenCalled();
    });

    it('uploads nothing when the form has mistakes in it', async () => {
      await updateRecipeAction(
        recipeId,
        EMPTY_RECIPE_FORM_STATE,
        formData({ name: '' })
      );

      expect(mocks.prepareRecipePhoto).not.toHaveBeenCalled();
    });

    it('deletes the new photo when the save threw (after a check) or the recipe is not found', async () => {
      mocks.prepareRecipePhoto.mockResolvedValue({ ok: true, image });
      mocks.updateRecipe.mockRejectedValueOnce(new Error('connection lost'));
      const failed = await updateRecipeAction(
        recipeId,
        EMPTY_RECIPE_FORM_STATE,
        formData()
      );
      expect(failed.formError).toBe('saveFailed');
      // A thrown save may still have been committed, so it is checked first.
      expect(mocks.discardUnsavedPhoto).toHaveBeenCalledWith(
        'user-1',
        image.publicId
      );
      expect(mocks.discardPhoto).not.toHaveBeenCalled();

      // "Not found" means nothing was written: no check is needed.
      mocks.updateRecipe.mockResolvedValueOnce(null);
      await run().rejects.toThrow('NEXT_NOT_FOUND');
      expect(mocks.discardPhoto).toHaveBeenCalledOnce();
      expect(mocks.discardPhoto).toHaveBeenCalledWith(image.publicId);
    });
  });

  it('uses the default language for a locale that is not supported', async () => {
    await expect(
      updateRecipeAction(
        recipeId,
        EMPTY_RECIPE_FORM_STATE,
        formData({ locale: 'fr' })
      )
    ).rejects.toThrow('NEXT_REDIRECT');

    expect(mocks.redirect).toHaveBeenCalledWith({
      href: `/recipes/${recipeId}`,
      locale: 'en',
    });
  });
});
