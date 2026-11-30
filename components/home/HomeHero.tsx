import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';

/** Styles the `<highlight>` part of the translated title. */
const highlight = (chunks: ReactNode) => (
  <span className="text-highlight">{chunks}</span>
);

/** Home page opening: the one question the app answers, and the main action. */
export const HomeHero = () => {
  const t = useTranslations('Home');

  return (
    <section className="relative isolate overflow-hidden">
      <div
        className="absolute -top-24 -right-24 -z-10 size-96 rounded-full bg-primary/15 blur-3xl"
        aria-hidden
      />
      <div
        className="absolute -bottom-24 -left-16 -z-10 size-80 rounded-full bg-highlight/15 blur-3xl"
        aria-hidden
      />
      <div className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6 sm:py-28">
        <h1 className="text-4xl leading-tight font-bold tracking-tight text-balance sm:text-6xl">
          {t.rich('heroTitle', { highlight })}
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-lg text-muted-foreground text-balance">
          {t('heroText')}
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button
            asChild
            size="lg"
            className="h-12 rounded-full px-8 text-base"
          >
            <Link href="/dinner">{t('findDinner')}</Link>
          </Button>
          <Button
            asChild
            size="lg"
            variant="outline"
            className="h-12 rounded-full px-8 text-base"
          >
            <Link href="/recipes">{t('browseRecipes')}</Link>
          </Button>
        </div>
      </div>
    </section>
  );
};
