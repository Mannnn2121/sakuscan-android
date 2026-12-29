import assert from 'node:assert/strict';
import {
  computeCartSummary,
  computeItemPricing,
  formatDigits,
  formatPercentLabel,
  formatRupiah,
  parsePercentInput,
  parseRupiahInput,
} from '../src/utils/pricing.ts';

// 1. Formatting & parsing
assert.equal(formatDigits(0), '0');
assert.equal(formatDigits(12500), '12.500');
assert.equal(formatDigits(1450000), '1.450.000');

assert.equal(formatRupiah(12500), 'Rp 12.500');
assert.equal(formatRupiah(0), 'Rp 0');
assert.equal(formatRupiah(-3500), '-Rp 3.500');

assert.equal(formatPercentLabel(12.5), '12,5');
assert.equal(formatPercentLabel(20), '20');

assert.equal(parseRupiahInput('Rp 15.000'), 15000);
assert.equal(parseRupiahInput('abc'), 0);
assert.equal(parseRupiahInput(''), 0);

assert.equal(parsePercentInput('12,5'), 12.5);
assert.equal(parsePercentInput('15%'), 15);
assert.equal(parsePercentInput('150'), 100);
assert.equal(parsePercentInput('-5'), 5);
assert.equal(parsePercentInput(''), 0);

// 2. Item pricing: no discount
{
  const p = computeItemPricing({
    originalPrice: 12000,
    discountMode: 'none',
    discountPercent: 20,
    customPrice: 9000,
    quantity: 3,
  });
  assert.equal(p.unitFinalPrice, 12000);
  assert.equal(p.unitDiscountAmount, 0);
  assert.equal(p.subtotalFinal, 36000);
  assert.equal(p.subtotalSavings, 0);
  assert.equal(p.hasDiscount, false);
  assert.equal(p.isPriceRaised, false);
}

// 3. Item pricing: percent discount (0%, 15%, 12.5%, 100%, clamped 150%)
{
  const zero = computeItemPricing({
    originalPrice: 10000,
    discountMode: 'percent',
    discountPercent: 0,
    customPrice: null,
    quantity: 2,
  });
  assert.equal(zero.unitFinalPrice, 10000);
  assert.equal(zero.hasDiscount, false);

  const fifteen = computeItemPricing({
    originalPrice: 20000,
    discountMode: 'percent',
    discountPercent: 15,
    customPrice: null,
    quantity: 2,
  });
  assert.equal(fifteen.unitFinalPrice, 17000);
  assert.equal(fifteen.unitDiscountAmount, 3000);
  assert.equal(fifteen.effectiveDiscountPercent, 15);
  assert.equal(fifteen.subtotalOriginal, 40000);
  assert.equal(fifteen.subtotalFinal, 34000);
  assert.equal(fifteen.subtotalSavings, 6000);
  assert.equal(fifteen.hasDiscount, true);

  const decimal = computeItemPricing({
    originalPrice: 16000,
    discountMode: 'percent',
    discountPercent: 12.5,
    customPrice: null,
    quantity: 1,
  });
  assert.equal(decimal.unitFinalPrice, 14000);
  assert.equal(decimal.effectiveDiscountPercent, 12.5);

  const full = computeItemPricing({
    originalPrice: 10000,
    discountMode: 'percent',
    discountPercent: 100,
    customPrice: null,
    quantity: 1,
  });
  assert.equal(full.unitFinalPrice, 0);
  assert.equal(full.subtotalSavings, 10000);

  const clamped = computeItemPricing({
    originalPrice: 10000,
    discountMode: 'percent',
    discountPercent: 150,
    customPrice: null,
    quantity: 1,
  });
  assert.equal(clamped.unitFinalPrice, 0);
  assert.equal(clamped.effectiveDiscountPercent, 100);
}

// 4. Item pricing: custom price (discounted, equal, raised, zero)
{
  const promo = computeItemPricing({
    originalPrice: 15000,
    discountMode: 'custom_price',
    discountPercent: 0,
    customPrice: 11900,
    quantity: 2,
  });
  assert.equal(promo.unitFinalPrice, 11900);
  assert.equal(promo.unitDiscountAmount, 3100);
  assert.equal(promo.effectiveDiscountPercent, 20.7);
  assert.equal(promo.subtotalFinal, 23800);
  assert.equal(promo.subtotalSavings, 6200);
  assert.equal(promo.hasDiscount, true);
  assert.equal(promo.isPriceRaised, false);

  const equal = computeItemPricing({
    originalPrice: 15000,
    discountMode: 'custom_price',
    discountPercent: 0,
    customPrice: 15000,
    quantity: 1,
  });
  assert.equal(equal.hasDiscount, false);
  assert.equal(equal.isPriceRaised, false);

  const raised = computeItemPricing({
    originalPrice: 10000,
    discountMode: 'custom_price',
    discountPercent: 0,
    customPrice: 12500,
    quantity: 2,
  });
  assert.equal(raised.unitFinalPrice, 12500);
  assert.equal(raised.unitDiscountAmount, 0);
  assert.equal(raised.subtotalFinal, 25000);
  assert.equal(raised.hasDiscount, false);
  assert.equal(raised.isPriceRaised, true);

  const free = computeItemPricing({
    originalPrice: 8000,
    discountMode: 'custom_price',
    discountPercent: 0,
    customPrice: 0,
    quantity: 1,
  });
  assert.equal(free.unitFinalPrice, 0);
  assert.equal(free.subtotalSavings, 8000);
  assert.equal(free.hasDiscount, true);
}

// 5. Cart summary aggregation
const summary = computeCartSummary([
  {
    id: '1',
    barcode: '111',
    name: 'Item A',
    originalPrice: 10000,
    discountMode: 'percent',
    discountPercent: 20,
    customPrice: null,
    quantity: 2,
    addedAt: 1,
  },
  {
    id: '2',
    barcode: '222',
    name: 'Item B',
    originalPrice: 15000,
    discountMode: 'custom_price',
    discountPercent: 0,
    customPrice: 12000,
    quantity: 1,
    addedAt: 2,
  },
  {
    id: '3',
    barcode: '333',
    name: 'Item C',
    originalPrice: 3500,
    discountMode: 'none',
    discountPercent: 0,
    customPrice: null,
    quantity: 3,
    addedAt: 3,
  },
]);

assert.equal(summary.uniqueItems, 3);
assert.equal(summary.totalQuantity, 6);
assert.equal(summary.totalOriginal, 45500);
assert.equal(summary.totalFinal, 38500);
assert.equal(summary.totalSavings, 7000);

console.log('ALL PRICING TESTS PASSED');
