// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeRecipeInput } from '@/__tests__/recipe-fixtures';
import { EMPTY_RECIPE_FORM_STATE } from '@/lib/recipes/recipe-form-state';

const mocks = vi.hoisted(() => ({
  requireCurrentUser: vi.fn(),
  createRecipe: vi.fn(),
  prepareRecipePhoto: vi.fn(),
  discardPhoto: vi.fn(),
  discardUnsavedPhoto: vi.fn(),
  revalidatePath: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock('@/lib/users/require-user', () => ({
  requireCurrentUser: mocks.requireCurrentUser,
}));
vi.mock('@/lib/recipes/recipe-store', () => ({
  createRecipe: mocks.createRecipe,
}));
vi.mock('@/lib/recipes/recipe-photo', () => ({
  prepareRecipePhoto: mocks.prepareRecipePhoto,
  discardPhoto: mocks.discardPhoto,
  discardUnsavedPhoto: mocks.discardUnsavedPhoto,
}));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('@/i18n/navigation', () => ({ redirect: mocks.redirect }));

const { createRecipeAction } = await import('./actions');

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

describe('createRecipeAction', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.requireCurrentUser.mockResolvedValue({ id: 'user-1' });
    mocks.createRecipe.mockResolvedValue('recipe-1');
    mocks.prepareRecipePhoto.mockResolvedValue({ ok: true, image: null });
    mocks.discardPhoto.mockResolvedValue(undefined);
    mocks.discardUnsavedPhoto.mockResolvedValue(undefined);
    // Like the real one, redirect does not return.
    mocks.redirect.mockImplementation(() => {
      throw new Error('NEXT_REDIRECT');
    });
  });

  it('saves the recipe for the signed-in user and opens it', async () => {
    await expect(
      createRecipeAction(EMPTY_RECIPE_FORM_STATE, formData({ locale: 'bg' }))
    ).rejects.toThrow('NEXT_REDIRECT');

    expect(mocks.createRecipe).toHaveBeenCalledWith(
      'user-1',
      makeRecipeInput({ steps: ['Chop.', 'Simmer.'] }),
      undefined
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/bg/recipes');
    expect(mocks.redirect).toHaveBeenCalledWith({
      href: '/recipes/recipe-1',
      locale: 'bg',
    });
  });

  it('passes the optional facts on, cleaned up', async () => {
    await expect(
      createRecipeAction(
        EMPTY_RECIPE_FORM_STATE,
        formData({
          description: 'A soup.',
          keywords: 'soup, easy',
          diets: ['VeganDiet', 'KosherDiet'],
          calories: '250',
          sourceUrl: 'https://example.com/soup',
        })
      )
    ).rejects.toThrow('NEXT_REDIRECT');

    expect(mocks.createRecipe).toHaveBeenCalledWith(
      'user-1',
      makeRecipeInput({
        steps: ['Chop.', 'Simmer.'],
        description: 'A soup.',
        keywords: ['soup', 'easy'],
        diets: ['VeganDiet', 'KosherDiet'],
        calories: 250,
        sourceUrl: 'https://example.com/soup',
      }),
      undefined
    );
  });

  it('refuses a link that is not a web link and saves nothing', async () => {
    const result = await createRecipeAction(
      EMPTY_RECIPE_FORM_STATE,
      formData({ sourceUrl: 'javascript:alert(1)' })
    );

    expect(result.errors).toEqual({ sourceUrl: 'invalid' });
    expect(result.values.sourceUrl).toBe('javascript:alert(1)');
    expect(mocks.createRecipe).not.toHaveBeenCalled();
  });

  it('takes the owner from the session, never from the form', async () => {
    await expect(
      createRecipeAction(
        EMPTY_RECIPE_FORM_STATE,
        formData({ userId: 'someone-else', user_id: 'someone-else' })
      )
    ).rejects.toThrow('NEXT_REDIRECT');

    expect(mocks.createRecipe.mock.calls[0][0]).toBe('user-1');
    expect(mocks.createRecipe.mock.calls[0][1]).not.toHaveProperty('userId');
  });

  it.each(['fr', '', '../admin'])(
    'falls back to the default language for the page language %j',
    async locale => {
      await expect(
        createRecipeAction(EMPTY_RECIPE_FORM_STATE, formData({ locale }))
      ).rejects.toThrow('NEXT_REDIRECT');

      expect(mocks.redirect).toHaveBeenCalledWith({
        href: '/recipes/recipe-1',
        locale: 'en',
      });
    }
  );

  it('returns the errors and the typed text for an invalid form', async () => {
    const state = await createRecipeAction(
      { ...EMPTY_RECIPE_FORM_STATE, attempt: 2 },
      formData({ name: '  ', ingredients: [], servings: 'many' })
    );

    expect(state.errors).toEqual({
      name: 'required',
      ingredients: 'required',
      servings: 'invalid',
    });
    expect(state.formError).toBeNull();
    expect(state.attempt).toBe(3);
    expect(state.values).toMatchObject({
      steps: ['Chop.', 'Simmer.'],
      servings: 'many',
    });
    expect(mocks.createRecipe).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it('reports a failed save without logging the recipe text', async () => {
    mocks.createRecipe.mockRejectedValue(new Error('connection lost'));
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const state = await createRecipeAction(EMPTY_RECIPE_FORM_STATE, formData());

    expect(state.formError).toBe('saveFailed');
    expect(state.errors).toEqual({});
    expect(state.values.name).toBe('Tomato soup');
    expect(state.attempt).toBe(1);
    expect(mocks.redirect).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });

  describe('photo', () => {
    const image = {
      publicId: 'whatisfordinner/recipes/abc',
      url: 'https://x/abc',
    };

    it('saves the uploaded photo with the recipe', async () => {
      mocks.prepareRecipePhoto.mockResolvedValue({ ok: true, image });
      const data = formData();

      await expect(
        createRecipeAction(EMPTY_RECIPE_FORM_STATE, data)
      ).rejects.toThrow('NEXT_REDIRECT');

      expect(mocks.prepareRecipePhoto).toHaveBeenCalledWith(data);
      expect(mocks.createRecipe).toHaveBeenCalledWith(
        'user-1',
        expect.anything(),
        image
      );
      expect(mocks.discardPhoto).not.toHaveBeenCalled();
    });

    it.each([
      'imageInvalid',
      'imageTooLarge',
      'imageUnavailable',
      'imageUploadFailed',
    ] as const)(
      'answers %s with a form error and saves nothing',
      async error => {
        mocks.prepareRecipePhoto.mockResolvedValue({ ok: false, error });

        const state = await createRecipeAction(
          EMPTY_RECIPE_FORM_STATE,
          formData()
        );

        expect(state.formError).toBe(error);
        expect(state.values.name).toBe('Tomato soup');
        expect(state.attempt).toBe(1);
        expect(mocks.createRecipe).not.toHaveBeenCalled();
        expect(mocks.redirect).not.toHaveBeenCalled();
      }
    );

    it('uploads nothing when the form has mistakes in it', async () => {
      await createRecipeAction(EMPTY_RECIPE_FORM_STATE, formData({ name: '' }));

      expect(mocks.prepareRecipePhoto).not.toHaveBeenCalled();
    });

    it('asks to delete the uploaded photo when the save threw', async () => {
      mocks.prepareRecipePhoto.mockResolvedValue({ ok: true, image });
      mocks.createRecipe.mockRejectedValue(new Error('connection lost'));

      const state = await createRecipeAction(
        EMPTY_RECIPE_FORM_STATE,
        formData()
      );

      expect(state.formError).toBe('saveFailed');
      // Not discardPhoto: a thrown save may still have been committed.
      expect(mocks.discardUnsavedPhoto).toHaveBeenCalledWith(
        'user-1',
        image.publicId
      );
      expect(mocks.discardPhoto).not.toHaveBeenCalled();
    });
  });

  it('does nothing for a visitor', async () => {
    mocks.requireCurrentUser.mockRejectedValue(new Error('NEXT_REDIRECT'));

    await expect(
      createRecipeAction(EMPTY_RECIPE_FORM_STATE, formData())
    ).rejects.toThrow('NEXT_REDIRECT');
    expect(mocks.createRecipe).not.toHaveBeenCalled();
  });
});
