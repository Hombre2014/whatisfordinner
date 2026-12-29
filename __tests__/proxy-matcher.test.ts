// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

vi.mock('@clerk/nextjs/server', () => ({ clerkMiddleware: () => () => null }));
vi.mock('next-intl/middleware', () => ({ default: () => () => null }));
vi.mock('next-intl/routing', () => ({
  defineRouting: (value: object) => value,
}));

const { config } = await import('@/proxy');
const runsFor = (path: string) =>
  config.matcher.some(source => new RegExp(`^${source}$`).test(path));

describe('proxy matcher', () => {
  it('leaves the barcode reader alone, so no language redirect breaks it', () => {
    expect(runsFor('/zxing_reader.wasm')).toBe(false);
    expect(runsFor('/en/kitchen')).toBe(true);
  });
});
