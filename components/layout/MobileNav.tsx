'use client';

import { Menu, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { NavLinks } from './NavLinks';

/** Slide-in menu for screens narrower than `md`. */
export const MobileNav = () => {
  const t = useTranslations('Nav');
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon-lg"
          className="md:hidden"
          aria-label={t('openMenu')}
        >
          <Menu aria-hidden />
        </Button>
      </SheetTrigger>
      {/* The built-in close button is English only, so we render our own. */}
      <SheetContent side="left" showCloseButton={false}>
        <SheetClose asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            className="absolute top-3 right-3"
            aria-label={t('closeMenu')}
          >
            <X aria-hidden />
          </Button>
        </SheetClose>
        <SheetHeader>
          <SheetTitle>{t('menu')}</SheetTitle>
          <SheetDescription className="sr-only">
            {t('menuDescription')}
          </SheetDescription>
        </SheetHeader>
        <nav aria-label={t('mobile')} className="px-4">
          <NavLinks orientation="vertical" onNavigate={() => setOpen(false)} />
        </nav>
      </SheetContent>
    </Sheet>
  );
};
