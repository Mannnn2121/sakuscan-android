import type { CatalogProduct, StoreProfile } from '../types/models';

export const DEFAULT_STORE_ID = 'umum';

export const DEFAULT_STORES: StoreProfile[] = [
  { id: 'umum', name: 'Umum', color: '#15803D', isBuiltIn: true },
  { id: 'indomaret', name: 'Indomaret', color: '#0369A1', isBuiltIn: true },
  { id: 'alfamart', name: 'Alfamart', color: '#DC2626', isBuiltIn: true },
  { id: 'supermarket', name: 'Supermarket', color: '#D97706', isBuiltIn: true },
];

export const CUSTOM_STORE_COLORS = [
  '#7C3AED',
  '#0D9488',
  '#DB2777',
  '#4F46E5',
  '#059669',
  '#EA580C',
];

export interface ResolvedStorePrice {
  price: number;
  matchedStore: boolean;
  priceStoreId: string;
}

export function resolveProductPriceForStore(
  product: CatalogProduct,
  storeId: string
): ResolvedStorePrice {
  const targetId = storeId || DEFAULT_STORE_ID;
  const storeEntry = product.storePrices?.[targetId];

  if (storeEntry && Number.isFinite(storeEntry.price) && storeEntry.price >= 0) {
    return {
      price: Math.round(storeEntry.price),
      matchedStore: true,
      priceStoreId: targetId,
    };
  }

  const umumEntry = product.storePrices?.[DEFAULT_STORE_ID];
  if (umumEntry && Number.isFinite(umumEntry.price) && umumEntry.price >= 0) {
    return {
      price: Math.round(umumEntry.price),
      matchedStore: targetId === DEFAULT_STORE_ID,
      priceStoreId: DEFAULT_STORE_ID,
    };
  }

  return {
    price: Math.max(0, Math.round(product.price)),
    matchedStore: targetId === DEFAULT_STORE_ID,
    priceStoreId: DEFAULT_STORE_ID,
  };
}

export function makeStoreId(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return slug ? `store_${slug}_${Date.now().toString(36)}` : `store_${Date.now().toString(36)}`;
}
