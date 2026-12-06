// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeRecipeInput } from '@/__tests__/recipe-fixtures';
import { EMPTY_IMPORT_FORM_STATE } from '@/lib/recipes/import/import-form';

const mocks = vi.hoisted(() => ({
  requireCurrentUser: vi.fn(),
  createRecipe: vi.fn(),
  findRecipeBySourceUrl: vi.fn(),
  discardUnsavedPhoto: vi.fn(),
  fetchRecipePage: vi.fn(),
  readRecipeFromHtml: vi.fn(),
  copyRecipeImage: vi.fn(),
  revalidatePath: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock('@/lib/users/require-user', () => ({
  requireCurrentUser: mocks.requireCurrentUser,
}));
vi.mock('@/lib/recipes/recipe-store', () => ({
  createRecipe: mocks.createRecipe,
  findRecipeBySourceUrl: mocks.findRecipeBySourceUrl,
}));
vi.mock('@/lib/recipes/recipe-photo', () => ({
  discardUnsavedPhoto: mocks.discardUnsavedPhoto,
}));
vi.mock('@/lib/recipes/import/read-recipe-page', () => ({
  fetchRecipePage: mocks.fetchRecipePage,
  readRecipeFromHtml: mocks.readRecipeFromHtml,
}));
vi.mock('@/lib/recipes/import/import-image', () => ({
  copyRecipeImage: mocks.copyRecipeImage,
}));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('@/i18n/navigation', () => ({ redirect: mocks.redirect }));

const { importRecipeAction } = await import('./actions');

const LINK = 'https://example.com/soup';
const IMAGE = { publicId: 'folder/abc', url: 'https://res.example/abc' };
const input = makeRecipeInput({ sourceUrl: LINK });

const formData = (fields: Record<string, string> = {}) => {
  const data = new FormData();
  for (const [key, value] of Object.entries({
    url: LINK,
    locale: 'en',
    ...fields,
  })) {
    data.set(key, value);
  }
  return data;
};

const run = (fields: Record<string, string> = {}, attempt = 0) =>
  importRecipeAction({ ...EMPTY_IMPORT_FORM_STATE, attempt }, formData(fields));

describe('importRecipeAction', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.requireCurrentUser.mockResolvedValue({ id: 'user-1' });
    mocks.findRecipeBySourceUrl.mockResolvedValue(null);
    mocks.fetchRecipePage.mockResolvedValue({
      ok: true,
      html: '<html/>',
      url: LINK,
    });
    mocks.readRecipeFromHtml.mockReturnValue({
      ok: true,
      input,
      imageUrl: 'https://cdn.example.com/a.jpg',
    });
    mocks.copyRecipeImage.mockResolvedValue(IMAGE);
    mocks.createRecipe.mockResolvedValue('recipe-1');
    mocks.discardUnsavedPhoto.mockResolvedValue(undefined);
    mocks.redirect.mockImplementation(() => {
      throw new Error('NEXT_REDIRECT');
    });
  });

  it('imports a link for the signed-in user and opens the recipe', async () => {
    await expect(run({ locale: 'bg' })).rejects.toThrow('NEXT_REDIRECT');

    expect(mocks.fetchRecipePage).toHaveBeenCalledWith(LINK);
    expect(mocks.readRecipeFromHtml).toHaveBeenCalledWith('<html/>', {
      pageUrl: LINK,
      sourceUrl: LINK,
      uiLocale: 'bg',
    });
    expect(mocks.copyRecipeImage).toHaveBeenCalledWith(
      'https://cdn.example.com/a.jpg'
    );
    expect(mocks.createRecipe).toHaveBeenCalledWith('user-1', input, IMAGE);
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/bg/recipes');
    expect(mocks.redirect).toHaveBeenCalledWith({
      href: '/recipes/recipe-1',
      locale: 'bg',
    });
  });

  it('needs a signed-in user before anything else', async () => {
    mocks.requireCurrentUser.mockRejectedValue(new Error('NEXT_REDIRECT'));

    await expect(run()).rejects.toThrow('NEXT_REDIRECT');

    expect(mocks.fetchRecipePage).not.toHaveBeenCalled();
    expect(mocks.createRecipe).not.toHaveBeenCalled();
  });

  it('uses the default language for a language it does not know', async () => {
    await expect(run({ locale: 'xx' })).rejects.toThrow('NEXT_REDIRECT');

    expect(mocks.redirect).toHaveBeenCalledWith({
      href: '/recipes/recipe-1',
      locale: 'en',
    });
  });

  it('saves the recipe without a photo when the photo cannot be copied', async () => {
    mocks.copyRecipeImage.mockResolvedValue(null);

    await expect(run()).rejects.toThrow('NEXT_REDIRECT');

    expect(mocks.createRecipe).toHaveBeenCalledWith('user-1', input, undefined);
  });

  it('copies no photo when the page has none', async () => {
    mocks.readRecipeFromHtml.mockReturnValue({
      ok: true,
      input,
      imageUrl: null,
    });

    await expect(run()).rejects.toThrow('NEXT_REDIRECT');

    expect(mocks.copyRecipeImage).not.toHaveBeenCalled();
  });

  describe('the form', () => {
    it.each([
      [{ url: '' }, 'urlRequired'],
      [{ url: 'not a link' }, 'invalidUrl'],
      [{ url: 'javascript:alert(1)' }, 'invalidUrl'],
      [{ url: 'https://u:p@example.com/' }, 'invalidUrl'],
    ])('refuses %j with %s and does nothing', async (fields, error) => {
      const state = await run(fields, 2);

      expect(state).toMatchObject({ error, duplicateId: null, attempt: 3 });
      expect(mocks.findRecipeBySourceUrl).not.toHaveBeenCalled();
      expect(mocks.fetchRecipePage).not.toHaveBeenCalled();
      expect(mocks.createRecipe).not.toHaveBeenCalled();
    });

    it('gives back what was typed', async () => {
      const state = await run({ url: ' nonsense ', html: '' });

      expect(state).toMatchObject({ url: 'nonsense', html: '' });
    });
  });

  describe('a page that is already in the library', () => {
    it('says so before fetching anything', async () => {
      mocks.findRecipeBySourceUrl.mockResolvedValue('recipe-9');

      const state = await run();

      expect(state).toMatchObject({
        error: 'duplicate',
        duplicateId: 'recipe-9',
      });
      expect(mocks.findRecipeBySourceUrl).toHaveBeenCalledWith('user-1', LINK);
      expect(mocks.fetchRecipePage).not.toHaveBeenCalled();
      expect(mocks.createRecipe).not.toHaveBeenCalled();
    });

    it('also looks at the address the page redirected to', async () => {
      mocks.fetchRecipePage.mockResolvedValue({
        ok: true,
        html: '<html/>',
        url: 'https://example.com/final',
      });
      mocks.findRecipeBySourceUrl
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce('recipe-7');

      const state = await run();

      expect(state).toMatchObject({
        error: 'duplicate',
        duplicateId: 'recipe-7',
      });
      expect(mocks.findRecipeBySourceUrl).toHaveBeenLastCalledWith(
        'user-1',
        'https://example.com/final'
      );
      expect(mocks.createRecipe).not.toHaveBeenCalled();
    });
  });

  describe('a page that cannot be used', () => {
    it.each([
      'unreachable',
      'timeout',
      'refused',
      'notHtml',
      'tooLarge',
      'invalidUrl',
    ])('passes on the fetch error %s', async error => {
      mocks.fetchRecipePage.mockResolvedValue({ ok: false, error });

      const state = await run();

      expect(state).toMatchObject({ error, url: LINK });
      expect(mocks.createRecipe).not.toHaveBeenCalled();
      expect(mocks.copyRecipeImage).not.toHaveBeenCalled();
    });

    it.each(['noRecipe', 'invalidRecipe'])(
      'passes on the reading error %s, and copies no photo',
      async error => {
        mocks.readRecipeFromHtml.mockReturnValue({ ok: false, error });

        expect(await run()).toMatchObject({ error });
        expect(mocks.copyRecipeImage).not.toHaveBeenCalled();
        expect(mocks.createRecipe).not.toHaveBeenCalled();
      }
    );
  });

  describe('pasted HTML', () => {
    it('reads it without fetching, and keeps the link as the source', async () => {
      await expect(run({ html: '<html>pasted</html>' })).rejects.toThrow(
        'NEXT_REDIRECT'
      );

      expect(mocks.fetchRecipePage).not.toHaveBeenCalled();
      expect(mocks.readRecipeFromHtml).toHaveBeenCalledWith(
        '<html>pasted</html>',
        { pageUrl: LINK, sourceUrl: LINK, uiLocale: 'en' }
      );
    });

    it('works without a link', async () => {
      await expect(
        run({ url: '', html: '<html>pasted</html>' })
      ).rejects.toThrow('NEXT_REDIRECT');

      expect(mocks.findRecipeBySourceUrl).toHaveBeenCalledWith('user-1', '');
      expect(mocks.readRecipeFromHtml).toHaveBeenCalledWith(
        '<html>pasted</html>',
        { pageUrl: null, sourceUrl: '', uiLocale: 'en' }
      );
    });

    it('gives back the pasted text when it cannot be read', async () => {
      mocks.readRecipeFromHtml.mockReturnValue({
        ok: false,
        error: 'noRecipe',
      });

      expect(await run({ html: '<p>nothing</p>' })).toMatchObject({
        error: 'noRecipe',
        html: '<p>nothing</p>',
      });
    });
  });

  describe('when saving fails', () => {
    it('checks and discards the copied photo, and reports saveFailed', async () => {
      mocks.createRecipe.mockRejectedValue(new Error('db down'));

      expect(await run()).toMatchObject({ error: 'saveFailed' });

      expect(mocks.discardUnsavedPhoto).toHaveBeenCalledWith(
        'user-1',
        'folder/abc'
      );
      expect(mocks.redirect).not.toHaveBeenCalled();
    });

    it('has no photo to discard when none was copied', async () => {
      mocks.copyRecipeImage.mockResolvedValue(null);
      mocks.createRecipe.mockRejectedValue(new Error('db down'));

      await run();

      expect(mocks.discardUnsavedPhoto).toHaveBeenCalledWith('user-1', null);
    });
  });
});
