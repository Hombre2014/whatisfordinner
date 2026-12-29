// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = vi.hoisted(() => ({
  findUserBarcodeItem: vi.fn(),
  findCachedProduct: vi.fn(),
  cacheProduct: vi.fn(),
  fetchProduct: vi.fn(),
  match: vi.fn(),
}));
vi.mock('./barcode-store', () => store);
vi.mock('./open-food-facts', () => ({ fetchProduct: store.fetchProduct }));
vi.mock('@/lib/ingredients/ingredient-dictionary', () => ({
  getIngredientMatcher: () => Promise.resolve({ match: store.match }),
}));

const { lookupBarcode } = await import('./lookup');

const CODE = '3017624010701';
const product = {
  name: 'Nutella',
  nameEn: null,
  nameBg: 'Нутела',
  quantity: 400,
  unit: 'g',
  categories: ['spreads', 'hazelnut spreads'],
};

beforeEach(() => {
  vi.resetAllMocks();
  store.findUserBarcodeItem.mockResolvedValue(null);
  store.findCachedProduct.mockResolvedValue(null);
  store.cacheProduct.mockResolvedValue(undefined);
  store.fetchProduct.mockResolvedValue({ status: 'found', product });
  store.match.mockReturnValue(null);
});

describe('lookupBarcode', () => {
  it('asks nothing for a text that is not a barcode', async () => {
    await expect(lookupBarcode('user-1', 'abc', 'en')).resolves.toEqual({
      status: 'invalid',
    });
    expect(store.findUserBarcodeItem).not.toHaveBeenCalled();
    expect(store.fetchProduct).not.toHaveBeenCalled();
  });

  it('fills in what this user saved before, without a call', async () => {
    store.findUserBarcodeItem.mockResolvedValue({
      name: 'Spread',
      quantity: 1,
      unit: null,
      ingredientId: 'chosen',
    });

    await expect(lookupBarcode('user-1', CODE, 'en')).resolves.toMatchObject({
      status: 'remembered',
      prefill: { name: 'Spread', ingredientId: 'chosen' },
    });
    expect(store.findUserBarcodeItem).toHaveBeenCalledWith('user-1', CODE);
    expect(store.fetchProduct).not.toHaveBeenCalled();
  });

  it('fetches a product once, caches it and matches its category', async () => {
    store.match.mockImplementation((name: string) =>
      name === 'hazelnut spreads' ? 'spread-id' : null
    );

    await expect(lookupBarcode('user-1', CODE, 'bg')).resolves.toEqual({
      status: 'found',
      barcode: CODE,
      prefill: {
        name: 'Нутела',
        quantity: 400,
        unit: 'g',
        ingredientId: 'spread-id',
      },
    });
    expect(store.cacheProduct).toHaveBeenCalledWith(CODE, product);
  });

  it('keeps the fetched product when caching it fails', async () => {
    store.cacheProduct.mockRejectedValue(new Error('down'));

    await expect(lookupBarcode('user-1', CODE, 'en')).resolves.toMatchObject({
      status: 'found',
      prefill: { name: 'Nutella', quantity: 400 },
    });
  });

  it('uses the cached product without a call', async () => {
    store.findCachedProduct.mockResolvedValue(product);

    await expect(lookupBarcode('user-1', CODE, 'en')).resolves.toMatchObject({
      prefill: { name: 'Nutella' },
    });
    expect(store.fetchProduct).not.toHaveBeenCalled();
  });

  it.each(['notFound', 'busy', 'unavailable'])(
    'passes "%s" on and caches nothing',
    async status => {
      store.fetchProduct.mockResolvedValue({ status });

      await expect(lookupBarcode('user-1', CODE, 'en')).resolves.toEqual({
        status,
        barcode: CODE,
      });
      expect(store.cacheProduct).not.toHaveBeenCalled();
    }
  );

  it('is unavailable when the database fails', async () => {
    store.findUserBarcodeItem.mockRejectedValue(new Error('down'));

    await expect(lookupBarcode('user-1', CODE, 'en')).resolves.toEqual({
      status: 'unavailable',
      barcode: CODE,
    });
  });
});
