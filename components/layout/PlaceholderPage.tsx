import { useTranslations } from 'next-intl';
import type { PageKey } from '@/lib/page-metadata';
import { ComingSoon } from './ComingSoon';

/** A "coming soon" page whose texts are read from `Pages.<page>`. */
export const PlaceholderPage = ({ page }: { page: PageKey }) => {
  const t = useTranslations('Pages');

  return (
    <ComingSoon
      title={t(`${page}.heading`)}
      description={t(`${page}.description`)}
    />
  );
};
