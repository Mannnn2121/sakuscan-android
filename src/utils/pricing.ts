import type { CartItem, CartSummary, ItemPricing } from '../types/models';

export function formatDigits(amount: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(amount) ? amount : 0));
  return String(safe).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function formatRupiah(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  if (rounded < 0) {
    return `-Rp ${formatDigits(Math.abs(rounded))}`;
  }
  return `Rp ${formatDigits(rounded)}`;
}

export function formatPercentLabel(percent: number): string {
  const rounded = Math.round((Number.isFinite(percent) ? percent : 0) * 10) / 10;
  return String(rounded).replace('.', ',');
}

export function parseRupiahInput(text: string): number {
  const digitsOnly = text.replace(/\D+/g, '');
  if (!digitsOnly) return 0;
  const parsed = Number.parseInt(digitsOnly, 10);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return parsed;
}

export function parsePercentInput(text: string): number {
  const normalized = text.replace(',', '.').replace(/[^0-9.]/g, '');
  if (!normalized) return 0;
  const parts = normalized.split('.');
  const clean = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : normalized;
  const parsed = Number.parseFloat(clean);
  if (!Number.isFinite(parsed)) return 0;
  return Math.min(100, Math.max(0, parsed));
}

export function computeItemPricing(
  item: Pick<CartItem, 'originalPrice' | 'discountMode' | 'discountPercent' | 'customPrice' | 'quantity'>
): ItemPricing {
  const unitOriginalPrice = Math.max(0, Math.round(Number.isFinite(item.originalPrice) ? item.originalPrice : 0));
  const quantity = Math.max(1, Math.round(Number.isFinite(item.quantity) ? item.quantity : 1));

  let unitFinalPrice = unitOriginalPrice;

  if (item.discountMode === 'percent' && item.discountPercent > 0) {
    const pct = Math.min(100, Math.max(0, Number.isFinite(item.discountPercent) ? item.discountPercent : 0));
    unitFinalPrice = Math.round(unitOriginalPrice * (1 - pct / 100));
  } else if (item.discountMode === 'custom_price' && item.customPrice !== null && Number.isFinite(item.customPrice)) {
    unitFinalPrice = Math.max(0, Math.round(item.customPrice));
  }

  const unitDiscountAmount = Math.max(0, unitOriginalPrice - unitFinalPrice);
  const effectiveDiscountPercent =
    unitOriginalPrice > 0 && unitFinalPrice < unitOriginalPrice
      ? Math.round(((unitOriginalPrice - unitFinalPrice) / unitOriginalPrice) * 1000) / 10
      : 0;
  const hasDiscount = unitDiscountAmount > 0;
  const isPriceRaised = unitFinalPrice > unitOriginalPrice;

  return {
    unitOriginalPrice,
    unitFinalPrice,
    unitDiscountAmount,
    effectiveDiscountPercent,
    subtotalOriginal: unitOriginalPrice * quantity,
    subtotalFinal: unitFinalPrice * quantity,
    subtotalSavings: unitDiscountAmount * quantity,
    hasDiscount,
    isPriceRaised,
  };
}

export function computeCartSummary(items: CartItem[]): CartSummary {
  let totalQuantity = 0;
  let totalOriginal = 0;
  let totalFinal = 0;
  let totalSavings = 0;

  for (const item of items) {
    const qty = Math.max(1, Math.round(Number.isFinite(item.quantity) ? item.quantity : 1));
    const pricing = computeItemPricing(item);
    totalQuantity += qty;
    totalOriginal += pricing.subtotalOriginal;
    totalFinal += pricing.subtotalFinal;
    totalSavings += pricing.subtotalSavings;
  }

  return {
    totalQuantity,
    uniqueItems: items.length,
    totalOriginal,
    totalFinal,
    totalSavings,
  };
}
