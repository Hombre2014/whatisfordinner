// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireCurrentUser: vi.fn(),
  deleteRecipe: vi.fn(),
  discardPhoto: vi.fn(),
  setRecipeFavorite: vi.fn(),
  revalidatePath: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock('@/lib/users/require-user', () => ({
  requireCurrentUser: mocks.requireCurrentUser,
}));
vi.mock('@/lib/recipes/recipe-store', () => ({
  deleteRecipe: mocks.deleteRecipe,
  setRecipeFavorite: mocks.setRecipeFavorite,
}));
vi.mock('@/lib/recipes/recipe-photo', () => ({
  discardPhoto: mocks.discardPhoto,
}));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('@/i18n/navigation', () => ({ redirect: mocks.redirect }));

const { deleteRecipeAction, setFavoriteAction } = await import('./actions');

const recipeId = '0b9f5d7e-2d3a-4c36-9b1e-6f4a8c1d2e3f';

const formData = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.requireCurrentUser.mockResolvedValue({ id: 'user-1' });
  mocks.deleteRecipe.mockResolvedValue({ imagePublicId: null });
  mocks.discardPhoto.mockResolvedValue(undefined);
  mocks.setRecipeFavorite.mockResolvedValue(true);
  // Like the real one, redirect does not return.
  mocks.redirect.mockImplementation(() => {
    throw new Error('NEXT_REDIRECT');
  });
});

describe('setFavoriteAction', () => {
  it.each([
    ['true', true],
    ['false', false],
  ])(
    'sets the favorite mark to %s for the signed-in user',
    async (sent, value) => {
      await setFavoriteAction(
        formData({ recipeId, favorite: sent, locale: 'bg' })
      );

      expect(mocks.setRecipeFavorite).toHaveBeenCalledWith(
        'user-1',
        recipeId,
        value
      );
      expect(mocks.revalidatePath).toHaveBeenCalledWith('/bg/recipes');
      expect(mocks.revalidatePath).toHaveBeenCalledWith(
        `/bg/recipes/${recipeId}`
      );
    }
  );

  it('takes the owner from the session, never from the form', async () => {
    await setFavoriteAction(
      formData({
        recipeId,
        favorite: 'true',
        userId: 'someone-else',
        user_id: 'someone-else',
      })
    );

    expect(mocks.setRecipeFavorite.mock.calls[0][0]).toBe('user-1');
  });

  it.each([
    ['a recipe id that is not a UUID', { recipeId: 'abc', favorite: 'true' }],
    ['a missing recipe id', { favorite: 'true' }],
    ['a state that is not true or false', { recipeId, favorite: 'maybe' }],
    ['a missing state', { recipeId }],
  ])('changes nothing for %s', async (_name, fields) => {
    await setFavoriteAction(formData(fields));

    expect(mocks.setRecipeFavorite).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it('refreshes nothing for a recipe the user does not own', async () => {
    mocks.setRecipeFavorite.mockResolvedValue(false);

    await setFavoriteAction(formData({ recipeId, favorite: 'true' }));

    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it('uses the default language for a locale that is not supported', async () => {
    await setFavoriteAction(
      formData({ recipeId, favorite: 'true', locale: 'fr' })
    );

    expect(mocks.revalidatePath).toHaveBeenCalledWith('/en/recipes');
  });

  it('sends a visitor to sign in before anything else', async () => {
    mocks.requireCurrentUser.mockRejectedValue(new Error('NEXT_REDIRECT'));

    await expect(
      setFavoriteAction(formData({ recipeId, favorite: 'true' }))
    ).rejects.toThrow('NEXT_REDIRECT');

    expect(mocks.setRecipeFavorite).not.toHaveBeenCalled();
  });
});

describe('deleteRecipeAction', () => {
  it('deletes the recipe photo after the recipe is gone', async () => {
    mocks.deleteRecipe.mockResolvedValue({ imagePublicId: 'photo/id' });

    await expect(deleteRecipeAction(formData({ recipeId }))).rejects.toThrow(
      'NEXT_REDIRECT'
    );

    expect(mocks.discardPhoto).toHaveBeenCalledWith('photo/id');
    expect(mocks.deleteRecipe.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.discardPhoto.mock.invocationCallOrder[0]
    );
  });

  it('deletes no photo for a recipe that was already gone', async () => {
    mocks.deleteRecipe.mockResolvedValue(null);

    await expect(deleteRecipeAction(formData({ recipeId }))).rejects.toThrow(
      'NEXT_REDIRECT'
    );

    expect(mocks.discardPhoto).toHaveBeenCalledWith(null);
  });

  it('deletes the recipe of the signed-in user and opens the library', async () => {
    await expect(
      deleteRecipeAction(formData({ recipeId, locale: 'bg' }))
    ).rejects.toThrow('NEXT_REDIRECT');

    expect(mocks.deleteRecipe).toHaveBeenCalledWith('user-1', recipeId);
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/bg/recipes');
    expect(mocks.redirect).toHaveBeenCalledWith({
      href: '/recipes',
      locale: 'bg',
    });
  });

  it('takes the owner from the session, never from the form', async () => {
    await expect(
      deleteRecipeAction(
        formData({ recipeId, userId: 'someone-else', user_id: 'someone-else' })
      )
    ).rejects.toThrow('NEXT_REDIRECT');

    expect(mocks.deleteRecipe.mock.calls[0][0]).toBe('user-1');
  });

  it('still opens the library when the recipe is already gone', async () => {
    mocks.deleteRecipe.mockResolvedValue(null);

    await expect(deleteRecipeAction(formData({ recipeId }))).rejects.toThrow(
      'NEXT_REDIRECT'
    );

    expect(mocks.redirect).toHaveBeenCalledWith({
      href: '/recipes',
      locale: 'en',
    });
  });

  it('does not ask the database about an id that is not a UUID', async () => {
    await expect(
      deleteRecipeAction(formData({ recipeId: "' or 1=1 --" }))
    ).rejects.toThrow('NEXT_REDIRECT');

    expect(mocks.deleteRecipe).not.toHaveBeenCalled();
  });

  it('sends a visitor to sign in before anything else', async () => {
    mocks.requireCurrentUser.mockRejectedValue(new Error('NEXT_REDIRECT'));

    await expect(deleteRecipeAction(formData({ recipeId }))).rejects.toThrow(
      'NEXT_REDIRECT'
    );

    expect(mocks.deleteRecipe).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});
