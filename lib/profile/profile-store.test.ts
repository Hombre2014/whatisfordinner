// @vitest-environment node
import type { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProfileInput } from './profile-input';
import { validateProfile } from './profile-input';
import { emptyProfileValues } from './profile-values';

const holder = vi.hoisted(() => ({
  calls: [] as { method: string; args: unknown[] }[],
  rows: [] as unknown[],
}));

const builder = (method: string) => {
  const query: Record<string, unknown> = {};
  const names = [
    'from',
    'where',
    'limit',
    'values',
    'onConflictDoUpdate',
    'set',
  ];
  for (const name of names) {
    query[name] = (...args: unknown[]) => {
      holder.calls.push({ method: `${method}.${name}`, args });
      return query;
    };
  }
  query.then = (resolve: (rows: unknown[]) => unknown) =>
    Promise.resolve(holder.rows).then(resolve);
  return query;
};
const db = {
  select: () => builder('select'),
  insert: () => builder('insert'),
  update: () => builder('update'),
  transaction: (run: (tx: unknown) => unknown) => run(db),
};
vi.mock('@/lib/db', () => ({ getDb: () => db }));

const { loadProfileValues, saveProfile } = await import('./profile-store');

const argOf = (method: string) =>
  holder.calls.find(call => call.method === method)?.args[0];
const paramsOf = (method: string) =>
  new PgDialect().sqlToQuery(argOf(method) as SQL).params;

beforeEach(() => {
  holder.calls = [];
  holder.rows = [];
});

describe('loadProfileValues', () => {
  it('is empty, in the page language, before the first save', async () => {
    await expect(loadProfileValues('user-1', 'en', 'bg')).resolves.toEqual(
      emptyProfileValues('bg')
    );
    expect(paramsOf('select.where')).toEqual(['user-1']);
  });

  it('turns the stored row into form text', async () => {
    holder.rows = [
      {
        ...emptyProfileValues('en'),
        likedCuisines: ['Italian', 'Greek'],
        spiceLevel: null,
        skillLevel: 'beginner',
        unitSystem: null,
        householdSize: 2,
        fatGoalG: 0,
        calorieGoal: null,
      },
    ];

    await expect(
      loadProfileValues('user-1', 'bg', 'en')
    ).resolves.toMatchObject({
      likedCuisines: 'Italian, Greek',
      spiceLevel: '',
      skillLevel: 'beginner',
      householdSize: '2',
      fatGoalG: '0',
      calorieGoal: '',
      language: 'bg',
    });
  });
});

describe('saveProfile', () => {
  const data = (): ProfileInput => {
    const checked = validateProfile(emptyProfileValues('bg'));
    if (!checked.ok) throw new Error('invalid');
    return checked.data;
  };

  it('writes the profile and the language of that user only', async () => {
    await saveProfile('user-1', data());

    expect(argOf('insert.values')).toMatchObject({ userId: 'user-1' });
    expect(argOf('insert.values')).not.toHaveProperty('language');
    expect(argOf('update.set')).toMatchObject({ locale: 'bg' });
    expect(paramsOf('update.where')).toEqual(['user-1']);
  });
});
