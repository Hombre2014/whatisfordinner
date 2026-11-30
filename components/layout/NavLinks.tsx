'use client';

import { usePathname } from '@/i18n/navigation';
import { NavList } from './NavList';

type NavLinksProps = {
  orientation?: 'horizontal' | 'vertical';
  onNavigate?: () => void;
};

/**
 * Navigation links that highlight the current page. The locale-aware
 * `usePathname` returns the path without the `/en` or `/bg` prefix.
 */
export const NavLinks = ({ orientation, onNavigate }: NavLinksProps) => (
  <NavList
    pathname={usePathname()}
    orientation={orientation}
    onNavigate={onNavigate}
  />
);
