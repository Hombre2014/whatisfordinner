import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

/** The placeholder pages that have a title in `messages/*.json` (`Pages`). */
export type PageKey =
  'recipes' | 'kitchen' | 'friends' | 'help' | 'dinner' | 'profile';

/** Builds the localized `<title>` for a page; the layout adds the site name. */
export const getPageMetadata = async (page: PageKey): Promise<Metadata> => {
  const t = await getTranslations('Pages');
  return { title: t(`${page}.metaTitle`) };
};
