// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchProduct } from './open-food-facts';

const request = vi.fn();
const answer = (body: unknown, status = 200) =>
  request.mockResolvedValue(new Response(JSON.stringify(body), { status }));

beforeEach(() => {
  request.mockReset();
  vi.stubGlobal('fetch', request);
  vi.stubEnv('OPENFOODFACTS_CONTACT_EMAIL', 'team@example.com');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('fetchProduct', () => {
  it('reads a product and says who is asking', async () => {
    answer({
      product: {
        product_name: 'Nutella',
        product_name_bg: ' Нутела ',
        product_quantity: 400,
        product_quantity_unit: 'g',
        categories_tags: ['en:spreads', 'fr:pates', 'en:hazelnut-spreads'],
      },
    });

    await expect(fetchProduct('3017624010701')).resolves.toEqual({
      status: 'found',
      product: {
        name: 'Nutella',
        nameEn: null,
        nameBg: 'Нутела',
        quantity: 400,
        unit: 'g',
        categories: ['spreads', 'hazelnut spreads'],
      },
    });
    const [url, options] = request.mock.calls[0];
    expect(url).toContain(
      'https://world.openfoodfacts.org/api/v3.6/product/3017624010701.json'
    );
    expect(options.headers['User-Agent']).toMatch(
      /^whatisfordinner\/[\d.]+ \(team@example\.com\)$/
    );
  });

  it('drops fields it cannot use instead of failing', async () => {
    answer({
      product: {
        product_name: 7,
        product_name_en: 'Juice',
        product_quantity: '1',
        product_quantity_unit: 'gallon',
      },
    });

    await expect(fetchProduct('96385074')).resolves.toMatchObject({
      status: 'found',
      product: { name: 'Juice', quantity: null, unit: null },
    });
  });

  it.each([
    [404, 'notFound'],
    [429, 'busy'],
    [503, 'busy'],
    [500, 'unavailable'],
  ])('reads status %i as %s', async (status, expected) => {
    answer({}, status);

    await expect(fetchProduct('96385074')).resolves.toEqual({
      status: expected,
    });
  });

  it('refuses an answer that is too large', async () => {
    answer({ product: { product_name: 'x'.repeat(70_000) } });

    await expect(fetchProduct('96385074')).resolves.toEqual({
      status: 'unavailable',
    });
  });

  it('does not follow redirects', async () => {
    answer({}, 404);

    await fetchProduct('96385074');

    expect(request.mock.calls[0][1].redirect).toBe('error');
  });

  it('is unavailable when the call or the answer is broken', async () => {
    request.mockRejectedValueOnce(new Error('timeout'));
    await expect(fetchProduct('96385074')).resolves.toEqual({
      status: 'unavailable',
    });

    answer({ nothing: true });
    await expect(fetchProduct('96385074')).resolves.toEqual({
      status: 'unavailable',
    });
  });
});
