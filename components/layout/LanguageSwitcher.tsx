'use client';

import { Languages } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { usePathname, useRouter } from '@/i18n/navigation';
import { routing, type AppLocale } from '@/i18n/routing';

// Each language is named in itself, so it can be found whatever the current
// interface language is. These are not translated on purpose.
const LOCALE_NAMES: Record<AppLocale, string> = {
  en: 'English',
  bg: 'Български',
};

const isAppLocale = (value: string): value is AppLocale =>
  (routing.locales as readonly string[]).includes(value);

/** Dropdown that switches the interface language and keeps the current page. */
export const LanguageSwitcher = () => {
  const t = useTranslations('Language');
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();

  const change = (next: string) => {
    if (isAppLocale(next) && next !== locale) {
      router.replace(pathname, { locale: next });
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="lg" aria-label={t('change')}>
          <Languages aria-hidden />
          <span aria-hidden className="text-sm font-semibold uppercase">
            {locale}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={locale} onValueChange={change}>
          {routing.locales.map(code => (
            <DropdownMenuRadioItem key={code} value={code} lang={code}>
              {LOCALE_NAMES[code]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
