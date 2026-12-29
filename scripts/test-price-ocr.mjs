import assert from 'node:assert/strict';
import { extractPricesFromOcrLines } from '../src/utils/priceOcr.ts';
import { resolveProductPriceForStore } from '../src/utils/storePrices.ts';
import { buildPriceSearchUrl } from '../src/utils/webSearchUrls.ts';

// 1. High-confidence Indonesian Rupiah formats
{
  assert.equal(extractPricesFromOcrLines(['Rp 14.900']).bestPrice, 14900);
  assert.equal(extractPricesFromOcrLines(['Rp.3.500,-']).bestPrice, 3500);
  assert.equal(extractPricesFromOcrLines(['RP 12,500']).bestPrice, 12500);
  assert.equal(extractPricesFromOcrLines(['Rp 125.000']).bestPrice, 125000);
  assert.equal(extractPricesFromOcrLines(['IDR 21.500']).bestPrice, 21500);
  assert.equal(extractPricesFromOcrLines(['Rp 14 900']).bestPrice, 14900);
  assert.equal(extractPricesFromOcrLines(['Rp14.900.00']).bestPrice, 14900);
}

// 2. OCR digit slips (O -> 0, l -> 1)
{
  assert.equal(extractPricesFromOcrLines(['Rp l4.900']).bestPrice, 14900);
  assert.equal(extractPricesFromOcrLines(['Rp 14.9OO']).bestPrice, 14900);
}

// 3. Dual-price minimarket promo tag + embedded newlines (as ML Kit textBlocks return)
{
  const result = extractPricesFromOcrLines([
    'INDOMIE GORENG 85G\nRp 3.500',
    'PROMO SPESIAL\nRp 2.900',
    '8998866200578',
    '16-31 Des 2026',
    'Diskon 17%',
  ]);
  assert.deepEqual(
    result.candidates.map((c) => c.value),
    [3500, 2900]
  );
  assert.equal(result.bestPrice, 3500);
}

// 4. Medium-confidence formatted numbers without Rp prefix
{
  const res = extractPricesFromOcrLines(['SUSU UHT 250ml', '7.500', '2026']);
  assert.equal(res.bestPrice, 7500);
  assert.equal(res.candidates.length, 1);
  assert.equal(res.candidates[0].confidence, 'medium');
}

// 5. Rejects weights, volumes, percentages, barcodes, and dates
{
  const noiseOnly = extractPricesFromOcrLines([
    '250ml',
    '600 ml',
    '120gr',
    '85g',
    '20%',
    '8998866200578',
    '12/12/2026',
    '2026',
  ]);
  assert.equal(noiseOnly.bestPrice, null);
  assert.deepEqual(noiseOnly.candidates, []);
}

// 6. Store price resolution (exact match vs fallback)
{
  const product = {
    barcode: '8998866200578',
    name: 'Indomie Goreng',
    price: 3500,
    storePrices: {
      umum: { price: 3500, updatedAt: 1 },
      indomaret: { price: 3200, updatedAt: 2 },
    },
    updatedAt: 2,
  };

  assert.deepEqual(resolveProductPriceForStore(product, 'indomaret'), {
    price: 3200,
    matchedStore: true,
    priceStoreId: 'indomaret',
  });

  assert.deepEqual(resolveProductPriceForStore(product, 'alfamart'), {
    price: 3500,
    matchedStore: false,
    priceStoreId: 'umum',
  });

  assert.deepEqual(resolveProductPriceForStore(product, 'umum'), {
    price: 3500,
    matchedStore: true,
    priceStoreId: 'umum',
  });
}

// 7. Web reference URL builder
{
  assert.equal(
    buildPriceSearchUrl('google', 'Indomie Goreng'),
    'https://www.google.com/search?q=harga%20Indomie%20Goreng'
  );
  assert.equal(
    buildPriceSearchUrl('indomaret', 'Aqua 600ml'),
    'https://www.klikindomaret.com/search/?key=Aqua%20600ml'
  );
  assert.equal(
    buildPriceSearchUrl('alfamart', '8998866200578'),
    'https://alfagift.id/find/8998866200578'
  );
}

console.log('ALL OCR, STORE PRICE, AND WEB SEARCH TESTS PASSED');
