import { describe, expect, it } from 'vitest';
import {
  EXPIRING_SOON_DAYS,
  daysUntil,
  expiryState,
  todayIsoDate,
} from './expiry';

const TODAY = '2026-12-26';

describe('expiryState', () => {
  it('has no state when there is no date', () => {
    expect(expiryState(null, TODAY)).toBe('none');
  });

  it('is expired once the date has passed', () => {
    expect(expiryState('2026-12-25', TODAY)).toBe('expired');
  });

  it('is soon on the day itself and up to the limit', () => {
    expect(expiryState(TODAY, TODAY)).toBe('soon');
    expect(expiryState(addDays(TODAY, EXPIRING_SOON_DAYS), TODAY)).toBe('soon');
  });

  it('is ok beyond the limit', () => {
    expect(expiryState(addDays(TODAY, EXPIRING_SOON_DAYS + 1), TODAY)).toBe(
      'ok'
    );
  });

  it('counts calendar days across a month and a leap day', () => {
    expect(daysUntil('2028-03-01', '2028-02-28')).toBe(2);
    expect(daysUntil('2027-01-01', '2026-12-31')).toBe(1);
  });
});

describe('todayIsoDate', () => {
  it('gives the UTC calendar day', () => {
    expect(todayIsoDate(new Date('2026-12-26T23:30:00Z'))).toBe('2026-12-26');
  });
});

const addDays = (day: string, count: number): string => {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
};
