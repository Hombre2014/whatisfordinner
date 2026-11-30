import { describe, expect, it } from 'vitest';
import { CLERK_LOCALIZATIONS } from './clerk';
import { routing } from './routing';

describe('CLERK_LOCALIZATIONS', () => {
  it('has an entry for every app locale', () => {
    expect(Object.keys(CLERK_LOCALIZATIONS).toSorted()).toEqual(
      [...routing.locales].toSorted()
    );
  });

  it('gives each locale its own Clerk text, English included', () => {
    // English must be explicit: an undefined value would not reset the text
    // after a switch from Bulgarian.
    expect(CLERK_LOCALIZATIONS.en.locale).toBe('en-US');
    expect(CLERK_LOCALIZATIONS.bg.locale).toBe('bg-BG');
  });
});
