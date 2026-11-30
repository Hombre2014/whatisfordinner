import { useTranslations } from 'next-intl';

/** Simple footer; more links come in later milestones. */
export const SiteFooter = () => {
  const t = useTranslations('Footer');

  return (
    <footer className="border-t bg-secondary/50">
      <div className="mx-auto max-w-6xl px-4 py-8 text-sm text-muted-foreground sm:px-6">
        <p>WhatIsForDinner · {t('tagline')}</p>
      </div>
    </footer>
  );
};
