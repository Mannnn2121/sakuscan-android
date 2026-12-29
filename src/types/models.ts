export interface StoreProfile {
  id: string;
  name: string;
  color: string;
  isBuiltIn?: boolean;
}

export interface StorePriceRecord {
  price: number;
  updatedAt: number;
}

export interface CatalogProduct {
  barcode: string;
  name: string;
  brand?: string;
  price: number;
  imageUrl?: string;
  category?: string;
  isSeed?: boolean;
  storePrices?: Record<string, StorePriceRecord>;
  updatedAt: number;
}

export type DiscountMode = 'none' | 'percent' | 'custom_price';

export interface CartItem {
  id: string;
  barcode: string;
  name: string;
  brand?: string;
  imageUrl?: string;
  category?: string;
  originalPrice: number;
  discountMode: DiscountMode;
  discountPercent: number;
  customPrice: number | null;
  quantity: number;
  addedAt: number;
}

export interface ItemPricing {
  unitOriginalPrice: number;
  unitFinalPrice: number;
  unitDiscountAmount: number;
  effectiveDiscountPercent: number;
  subtotalOriginal: number;
  subtotalFinal: number;
  subtotalSavings: number;
  hasDiscount: boolean;
  isPriceRaised: boolean;
}

export interface CartSummary {
  totalQuantity: number;
  uniqueItems: number;
  totalOriginal: number;
  totalFinal: number;
  totalSavings: number;
}

export interface LookupProductData {
  barcode: string;
  name: string;
  brand?: string;
  price: number;
  imageUrl?: string;
  category?: string;
}

export interface OnlinePriceInfo {
  price: number;
  currency: 'IDR';
  storeName?: string;
  date?: string;
  isDiscounted?: boolean;
}

export interface LookupResult {
  source: 'local' | 'online' | 'none';
  matchedStore?: boolean;
  priceStoreId?: string;
  onlinePriceInfo?: OnlinePriceInfo;
  product: LookupProductData;
}

export type TabKey = 'scan' | 'cart' | 'catalog';
