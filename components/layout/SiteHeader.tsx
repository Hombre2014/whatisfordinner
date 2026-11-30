import { useTranslations } from 'next-intl';
import { Suspense } from 'react';
import { Link } from '@/i18n/navigation';
import { AuthControls } from './AuthControls';
import { LanguageSwitcher } from './LanguageSwitcher';
import { MobileNav } from './MobileNav';
import { NavLinks } from './NavLinks';
import { NavList } from './NavList';
import { ThemeToggle } from './ThemeToggle';

/** Sticky top bar: menu (mobile), logo, main navigation, language and theme. */
export const SiteHeader = () => {
  const t = useTranslations('Nav');

  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-6">
        <MobileNav />
        <Link
          href="/"
          className="font-heading text-xl font-bold tracking-tight text-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          WhatIsForDinner
        </Link>
        <nav aria-label={t('main')} className="ml-6 hidden md:block">
          <Suspense fallback={<NavList pathname={null} />}>
            <NavLinks />
          </Suspense>
        </nav>
        <div className="ml-auto flex items-center gap-1">
          {/* Reads the path, which is only known at runtime on the sign-in and
              sign-up catch-all routes, so it streams in. */}
          <Suspense fallback={<div aria-hidden className="h-9 w-16" />}>
            <LanguageSwitcher />
          </Suspense>
          <ThemeToggle />
          <Suspense fallback={<div aria-hidden className="h-9 w-16" />}>
            <AuthControls />
          </Suspense>
        </div>
      </div>
    </header>
  );
};
