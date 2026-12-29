import assert from 'node:assert/strict';
import {
  groupCatalogByCategory,
  inferCategoryFromProductInfo,
  normalizeCategory,
  PRODUCT_CATEGORIES,
} from '../src/utils/categories.ts';
import { SEED_PRODUCTS } from '../src/data/seedProducts.ts';
import { extractBestIdrPriceFromOpenPrices } from '../src/utils/openPrices.ts';

// 1. Category inference
assert.equal(inferCategoryFromProductInfo(['en:instant-noodles'], '', 'Mie Sedaap'), 'Mi Instan');
assert.equal(inferCategoryFromProductInfo(['en:chocolate-bar-with-almond'], '', 'SilverQueen'), 'Camilan');
assert.equal(inferCategoryFromProductInfo(['en:mineral-waters'], '', 'Aqua 600ml'), 'Minuman');
assert.equal(inferCategoryFromProductInfo([], '', 'Ultra Milk Cokelat 250ml'), 'Susu');
assert.equal(inferCategoryFromProductInfo([], '', 'Kopi Kapal Api Special 165g'), 'Kopi & Teh');
assert.equal(inferCategoryFromProductInfo([], '', 'Bimoli Minyak Goreng 1L'), 'Sembako');
assert.equal(inferCategoryFromProductInfo([], '', 'Pepsodent Pasta Gigi 120g'), 'Perawatan');
assert.equal(inferCategoryFromProductInfo([], '', 'Sunlight Jeruk Nipis 650ml'), 'Rumah Tangga');
assert.equal(inferCategoryFromProductInfo([], '', 'Tolak Angin Cair'), 'Kesehatan');
assert.equal(inferCategoryFromProductInfo([], '', 'Barang Misterius XYZ'), 'Lainnya');

assert.equal(normalizeCategory('minuman'), 'Minuman');
assert.equal(normalizeCategory('unknown_cat'), 'Lainnya');
assert.equal(normalizeCategory(undefined), 'Lainnya');

// 2. Open Prices IDR extraction (using real schema sample from live API check)
{
  const liveSample = {
    items: [
      {
        price: 1.99,
        currency: 'EUR',
        date: '2025-01-01',
      },
      {
        price: 18900.0,
        currency: 'IDR',
        date: '2024-07-26',
        price_is_discounted: false,
        location: { osm_name: 'Alfamart' },
        product: {
          product_name: 'Almonds with milk chocolate',
          quantity: '55 g',
          brands: 'Silver Queen',
          categories_tags: ['en:chocolate bar with almond'],
          image_url: 'https://images.openfoodfacts.org/example.jpg',
        },
      },
    ],
  };

  const extracted = extractBestIdrPriceFromOpenPrices(liveSample);
  assert.deepEqual(extracted.priceInfo, {
    price: 18900,
    currency: 'IDR',
    storeName: 'Alfamart',
    date: '2024-07-26',
    isDiscounted: false,
  });
  assert.equal(extracted.fallbackProduct?.brand, 'Silver Queen');
  assert.equal(extracted.fallbackProduct?.name, 'Almonds with milk chocolate 55 g');

  assert.equal(extractBestIdrPriceFromOpenPrices({ items: [] }).priceInfo, null);
  assert.equal(extractBestIdrPriceFromOpenPrices(null).priceInfo, null);
  assert.equal(
    extractBestIdrPriceFromOpenPrices({ items: [{ price: 2.5, currency: 'USD' }] }).priceInfo,
    null
  );
}

// 3. Seed catalog integrity
{
  assert.ok(SEED_PRODUCTS.length >= 40, `Expected >= 40 seed products, got ${SEED_PRODUCTS.length}`);
  const validCatIds = new Set(PRODUCT_CATEGORIES.map((c) => c.id));
  const seenBarcodes = new Set();
  for (const p of SEED_PRODUCTS) {
    assert.ok(p.barcode && !seenBarcodes.has(p.barcode), `Duplicate/empty barcode: ${p.barcode}`);
    seenBarcodes.add(p.barcode);
    assert.ok(p.name.trim().length > 0, `Empty name for ${p.barcode}`);
    assert.ok(p.price > 0, `Non-positive price for ${p.barcode}`);
    assert.ok(validCatIds.has(p.category), `Invalid category ${p.category} for ${p.barcode}`);
  }
  const sedaap = SEED_PRODUCTS.find((p) => p.barcode === '8998866200578');
  assert.ok(sedaap && sedaap.name.includes('Sedaap'), 'Expected 8998866200578 to be Mie Sedaap');
  const sq = SEED_PRODUCTS.find((p) => p.barcode === '8991001121400');
  assert.equal(sq?.price, 18900);
}

// 4. Grouping & price range calculation
{
  const grouped = groupCatalogByCategory(SEED_PRODUCTS, (p) => p.price);
  assert.equal(grouped[0].category, 'Minuman');
  assert.equal(grouped[0].count, 7);
  assert.equal(grouped[0].minPrice, 3500);
  assert.equal(grouped[0].maxPrice, 8500);
  const totalCount = grouped.reduce((acc, s) => acc + s.count, 0);
  assert.equal(totalCount, SEED_PRODUCTS.length);
  assert.equal(grouped.some((s) => s.category === 'Lainnya'), false);
}

console.log('ALL CATALOG, CATEGORY, AND OPEN PRICES TESTS PASSED');
