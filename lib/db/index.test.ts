import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  Pool: vi.fn(),
  drizzle: vi.fn(() => ({ client: 'db' })),
  neonConfig: {} as { webSocketConstructor?: unknown },
}));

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

  it('throws a clear error when DATABASE_URL is missing', async () => {
    vi.stubEnv('DATABASE_URL', '');
    const { getDb } = await import('./index');

    expect(() => getDb()).toThrow('DATABASE_URL is not set');
  });
});
