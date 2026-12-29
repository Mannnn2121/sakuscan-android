import type { OnlinePriceInfo } from '../types/models';

interface OpenPricesItem {
  price?: number;
  currency?: string;
  date?: string;
  price_is_discounted?: boolean;
  location?: {
    osm_name?: string | null;
  } | null;
  product?: {
    product_name?: string | null;
    brands?: string | null;
    quantity?: string | null;
    categories_tags?: string[] | null;
    image_url?: string | null;
  } | null;
}

interface OpenPricesResponse {
  items?: OpenPricesItem[];
}

export interface ExtractedOpenPriceResult {
  priceInfo: OnlinePriceInfo | null;
  fallbackProduct?: {
    name?: string;
    brand?: string;
    imageUrl?: string;
    categoriesTags?: string[];
  };
}

export function extractBestIdrPriceFromOpenPrices(payload: unknown): ExtractedOpenPriceResult {
  if (!payload || typeof payload !== 'object') {
    return { priceInfo: null };
  }

  const items = (payload as OpenPricesResponse).items;
  if (!Array.isArray(items) || items.length === 0) {
    return { priceInfo: null };
  }

  for (const item of items) {
    const currency = typeof item?.currency === 'string' ? item.currency.toUpperCase() : '';
    const rawPrice = item?.price;
    if (
      currency === 'IDR' &&
      typeof rawPrice === 'number' &&
      Number.isFinite(rawPrice) &&
      rawPrice > 0
    ) {
      const storeName =
        typeof item.location?.osm_name === 'string' && item.location.osm_name.trim()
          ? item.location.osm_name.trim()
          : undefined;
      const date =
        typeof item.date === 'string' && item.date.trim() ? item.date.trim() : undefined;

      const p = item.product;
      const fallbackRawName = (p?.product_name || '').trim();
      const qty = (p?.quantity || '').trim();
      const shouldAppendQty =
        fallbackRawName && qty && !fallbackRawName.toLowerCase().includes(qty.toLowerCase());

      return {
        priceInfo: {
          price: Math.round(rawPrice),
          currency: 'IDR',
          storeName,
          date,
          isDiscounted: Boolean(item.price_is_discounted),
        },
        fallbackProduct: p
          ? {
              name: fallbackRawName
                ? shouldAppendQty
                  ? `${fallbackRawName} ${qty}`
                  : fallbackRawName
                : undefined,
              brand: p.brands?.split(',')[0]?.trim() || undefined,
              imageUrl: p.image_url || undefined,
              categoriesTags: Array.isArray(p.categories_tags) ? p.categories_tags : undefined,
            }
          : undefined,
      };
    }
  }

  return { priceInfo: null };
}
