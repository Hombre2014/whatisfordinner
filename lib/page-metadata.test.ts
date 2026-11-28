import { getTranslations } from 'next-intl/server';
import { describe, expect, it, vi } from 'vitest';
import { getPageMetadata } from './page-metadata';

vi.mock('next-intl/server', () => ({ getTranslations: vi.fn() }));

describe('getPageMetadata', () => {
  it('uses the translated page title', async () => {
    const t = vi.fn().mockReturnValue('Recipes');
    vi.mocked(getTranslations).mockResolvedValue(
      t as unknown as Awaited<ReturnType<typeof getTranslations>>
    );

    await expect(getPageMetadata('recipes')).resolves.toEqual({
      title: 'Recipes',
    });
    expect(getTranslations).toHaveBeenCalledWith('Pages');
    expect(t).toHaveBeenCalledWith('recipes.metaTitle');
  });
});
