import { ClerkProvider } from '@clerk/nextjs';
import type { Metadata } from 'next';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Nunito_Sans, Rubik } from 'next/font/google';
import { notFound } from 'next/navigation';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { ThemeProvider } from '@/components/layout/ThemeProvider';
import { CLERK_LOCALIZATIONS } from '@/i18n/clerk';
import { routing } from '@/i18n/routing';
import '../globals.css';

// Rubik for headings, Nunito Sans for body text. Both include the Cyrillic
// subset, which the Bulgarian interface needs.
const rubik = Rubik({
  variable: '--font-rubik',
  subsets: ['latin', 'cyrillic'],
});

const nunitoSans = Nunito_Sans({
  variable: '--font-nunito-sans',
  subsets: ['latin', 'cyrillic'],
});

/** Every locale is prerendered, as `cacheComponents` requires a value. */
export const generateStaticParams = () =>
  routing.locales.map(locale => ({ locale }));

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations('Metadata');
  return {
    title: {
      default: 'WhatIsForDinner',
      template: '%s · WhatIsForDinner',
    },
    description: t('description'),
  };
};

export default async function RootLayout({
  children,
  params,
}: LayoutProps<'/[locale]'>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const t = await getTranslations('Nav');

  return (
    // suppressHydrationWarning: next-themes sets the theme class on <html>
    // before React hydrates.
    <html
      lang={locale}
      suppressHydrationWarning
      className={`${rubik.variable} ${nunitoSans.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <ClerkProvider
          localization={CLERK_LOCALIZATIONS[locale]}
          signInUrl={`/${locale}/sign-in`}
          signUpUrl={`/${locale}/sign-up`}
          afterSignOutUrl={`/${locale}`}
        >
          <NextIntlClientProvider>
            <ThemeProvider
              attribute="class"
              defaultTheme="system"
              enableSystem
              disableTransitionOnChange
            >
              <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
              >
                {t('skipToContent')}
              </a>
              <SiteHeader />
              <main id="main-content" className="flex-1">
                {children}
              </main>
              <SiteFooter />
            </ThemeProvider>
          </NextIntlClientProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
