/**
 * Main navigation. `key` is the entry in `messages/*.json` (`Nav`), and
 * `href` has no locale prefix: the locale-aware `Link` adds it.
 */
export const NAV_ITEMS = [
  { key: 'home', href: '/' },
  { key: 'recipes', href: '/recipes' },
  { key: 'kitchen', href: '/kitchen' },
  { key: 'friends', href: '/friends' },
  { key: 'profile', href: '/profile' },
  { key: 'help', href: '/help' },
] as const;

export type NavItem = (typeof NAV_ITEMS)[number];

/** True when `pathname` is the item's page or one of its sub-pages. */
export const isNavItemActive = (item: NavItem, pathname: string | null) => {
  if (pathname === null) return false;
  return item.href === '/'
    ? pathname === '/'
    : pathname === item.href || pathname.startsWith(`${item.href}/`);
};
