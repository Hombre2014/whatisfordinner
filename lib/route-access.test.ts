import { describe, expect, it } from 'vitest';
import {
  getLocaleFromPath,
  isNonPagePath,
  isProtectedPath,
} from './route-access';

describe('isProtectedPath', () => {
  it.each([
    '/en/recipes',
    '/bg/recipes',
    '/en/kitchen',
    '/bg/profile',
    '/en/friends',
    '/bg/dinner',
    '/en/recipes/42/edit',
  ])('protects %s', path => {
    expect(isProtectedPath(path)).toBe(true);
  });

  it.each([
    '/',
    '/en',
    '/bg',
    '/en/help',
    '/en/sign-in',
    '/bg/sign-up/verify-email-address',
    '/recipes',
    '/fr/recipes',
    '/en/recipes-and-more',
  ])('leaves %s public', path => {
    expect(isProtectedPath(path)).toBe(false);
  });
});

describe('getLocaleFromPath', () => {
  it('reads the locale prefix', () => {
    expect(getLocaleFromPath('/bg/recipes')).toBe('bg');
    expect(getLocaleFromPath('/en')).toBe('en');
  });

  it('returns null without a known locale', () => {
    expect(getLocaleFromPath('/')).toBeNull();
    expect(getLocaleFromPath('/recipes')).toBeNull();
    expect(getLocaleFromPath('/fr/recipes')).toBeNull();
  });
});

describe('isNonPagePath', () => {
  it.each([
    '/api',
    '/api/webhooks/clerk',
    '/trpc/x',
    '/__clerk/v1',
    '/_vercel/x',
  ])('skips %s', path => {
    expect(isNonPagePath(path)).toBe(true);
  });

  it.each(['/en/api-keys', '/en', '/apiary'])('keeps %s', path => {
    expect(isNonPagePath(path)).toBe(false);
  });
});
