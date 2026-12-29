'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';

/**
 * Shown when the profile cannot be read. The error itself is neither shown nor
 * logged here: it can carry allergies or diets.
 */
export default function ProfileError({ retry }: { retry: () => void }) {
  const t = useTranslations('Profile');

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">{t('loadError.heading')}</h1>
      <p role="alert">{t('loadError.message')}</p>
      <Button type="button" onClick={() => retry()}>
        {t('loadError.retry')}
      </Button>
    </div>
  );
}
