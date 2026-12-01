import { describe, expect, it } from 'vitest';
import {
  parseDeletedUserId,
  parseWebhookUser,
  toUserValues,
  type ClerkUserInput,
} from './clerk-user';

const payload = {
  id: 'user_1',
  primary_email_address_id: 'idn_2',
  email_addresses: [
    { id: 'idn_1', email_address: 'old@example.com' },
    { id: 'idn_2', email_address: 'main@example.com' },
  ],
  first_name: 'Ana',
  last_name: 'Ivanova',
  username: null,
  locale: null,
  updated_at: 1_700_000_000_000,
};

describe('parseWebhookUser', () => {
  it('reads the primary email address', () => {
    expect(parseWebhookUser(payload)).toEqual({
      id: 'user_1',
      email: 'main@example.com',
      firstName: 'Ana',
      lastName: 'Ivanova',
      username: null,
      locale: null,
      updatedAt: new Date(1_700_000_000_000),
    });
  });

  it('falls back to the first email when no primary is set', () => {
    const result = parseWebhookUser({
      ...payload,
      primary_email_address_id: null,
    });

    expect(result?.email).toBe('old@example.com');
  });

  it('accepts a payload without a locale field', () => {
    const withoutLocale: Record<string, unknown> = { ...payload };
    delete withoutLocale.locale;

    expect(parseWebhookUser(withoutLocale)?.locale).toBeNull();
  });

  it('returns null when there is no email address', () => {
    expect(parseWebhookUser({ ...payload, email_addresses: [] })).toBeNull();
  });

  it.each([
    null,
    'text',
    {},
    { ...payload, id: '' },
    { ...payload, updated_at: 'yesterday' },
    { ...payload, updated_at: undefined },
  ])('returns null for malformed data %#', data => {
    expect(parseWebhookUser(data)).toBeNull();
  });
});

describe('parseDeletedUserId', () => {
  it('returns the id', () => {
    expect(parseDeletedUserId({ id: 'user_1', deleted: true })).toBe('user_1');
  });

  it.each([null, {}, { id: '' }, { id: 5 }])('returns null for %j', data => {
    expect(parseDeletedUserId(data)).toBeNull();
  });
});

describe('toUserValues', () => {
  const base: ClerkUserInput = {
    id: 'user_1',
    email: 'ana@example.com',
    firstName: 'Ana',
    lastName: 'Ivanova',
    username: 'anai',
    locale: null,
    updatedAt: new Date(1_700_000_000_000),
  };

  it('uses the full name when there is one', () => {
    expect(toUserValues(base)).toEqual({
      clerkUserId: 'user_1',
      email: 'ana@example.com',
      displayName: 'Ana Ivanova',
      locale: 'en',
      clerkUpdatedAt: new Date(1_700_000_000_000),
    });
  });

  it('uses a single name part', () => {
    expect(toUserValues({ ...base, lastName: null }).displayName).toBe('Ana');
  });

  it('falls back to the username, then to the email name', () => {
    const noName = { ...base, firstName: null, lastName: null };

    expect(toUserValues(noName).displayName).toBe('anai');
    expect(toUserValues({ ...noName, username: null }).displayName).toBe('ana');
  });

  it('maps Bulgarian locale tags and defaults everything else to English', () => {
    expect(toUserValues({ ...base, locale: 'bg-BG' }).locale).toBe('bg');
    expect(toUserValues({ ...base, locale: 'BG' }).locale).toBe('bg');
    expect(toUserValues({ ...base, locale: 'de-DE' }).locale).toBe('en');
  });
});
