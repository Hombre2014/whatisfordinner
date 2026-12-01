import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const on = vi.fn();
  return {
    on,
    Pool: vi.fn(function () {
      return { on };
    }),
    drizzle: vi.fn(() => ({ client: 'db' })),
    neonConfig: {} as { webSocketConstructor?: unknown },
  };
});

vi.mock('@neondatabase/serverless', () => ({
  Pool: mocks.Pool,
  neonConfig: mocks.neonConfig,
}));
vi.mock('drizzle-orm/neon-serverless', () => ({ drizzle: mocks.drizzle }));
vi.mock('ws', () => ({ default: 'ws-constructor' }));

describe('getDb', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('creates one pooled client from DATABASE_URL and reuses it', async () => {
    vi.stubEnv('DATABASE_URL', 'postgresql://example');
    const { getDb } = await import('./index');

    const first = getDb();
    const second = getDb();

    expect(first).toBe(second);
    expect(mocks.Pool).toHaveBeenCalledTimes(1);
    expect(mocks.Pool).toHaveBeenCalledWith({
      connectionString: 'postgresql://example',
    });
    expect(mocks.neonConfig.webSocketConstructor).toBe('ws-constructor');
  });

  it('handles idle connection errors without throwing or leaking details', async () => {
    vi.stubEnv('DATABASE_URL', 'postgresql://user:secret@example');
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const { getDb } = await import('./index');

    getDb();

    expect(mocks.on).toHaveBeenCalledWith('error', expect.any(Function));
    const handler = mocks.on.mock.calls[0][1] as (error: Error) => void;
    expect(() =>
      handler(new Error('postgresql://user:secret@example dropped'))
    ).not.toThrow();
    expect(consoleError).toHaveBeenCalledWith(
      'Idle database connection failed.'
    );
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain('secret');
  });

  it('throws a clear error when DATABASE_URL is missing', async () => {
    vi.stubEnv('DATABASE_URL', '');
    const { getDb } = await import('./index');

    expect(() => getDb()).toThrow('DATABASE_URL is not set');
  });
});
