import type { CatalogProduct, LookupResult } from '../types/models';
import { inferCategoryFromProductInfo } from '../utils/categories';
import { extractBestIdrPriceFromOpenPrices } from '../utils/openPrices';
import { DEFAULT_STORE_ID, resolveProductPriceForStore } from '../utils/storePrices';

export { extractBestIdrPriceFromOpenPrices };

const LOOKUP_TIMEOUT_MS = 5500;

interface OpenFoodFactsResponse {
  status?: number;
  product?: {
    product_name?: string;
    product_name_id?: string;
    brands?: string;
    categories?: string;
    categories_tags?: string[];
    image_small_url?: string;
    quantity?: string;
  };
}

async function fetchJsonWithTimeout(url: string, signal: AbortSignal): Promise<unknown | null> {
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'User-Agent': 'SakuScan/1.2 (Expo Mobile App)',
    },
    signal,
  });

  if (!response.ok) return null;
  return response.json();
}

export async function lookupProductByBarcode(
  rawBarcode: string,
  localCatalog: Record<string, CatalogProduct>,
  activeStoreId: string = DEFAULT_STORE_ID
): Promise<LookupResult> {
  const barcode = rawBarcode.trim();
  if (!barcode) {
    return {
      source: 'none',
      product: { barcode: '', name: '', price: 0 },
    };
  }

  const local = localCatalog[barcode];
  if (local) {
    const resolved = resolveProductPriceForStore(local, activeStoreId);
    return {
      source: 'local',
      matchedStore: resolved.matchedStore,
      priceStoreId: resolved.priceStoreId,
      product: {
        barcode: local.barcode,
        name: local.name,
        brand: local.brand,
        price: resolved.price,
        imageUrl: local.imageUrl,
        category: local.category,
      },
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), LOOKUP_TIMEOUT_MS);

  try {
    const offUrl = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(
      barcode
    )}.json?fields=product_name,product_name_id,brands,categories,categories_tags,image_small_url,quantity`;

    const pricesUrl = `https://prices.openfoodfacts.org/api/v1/prices?product_code=${encodeURIComponent(
      barcode
    )}&currency=IDR&size=5&order_by=-date`;

    const [offSettled, pricesSettled] = await Promise.allSettled([
      fetchJsonWithTimeout(offUrl, controller.signal),
      fetchJsonWithTimeout(pricesUrl, controller.signal),
    ]);

    const offData =
      offSettled.status === 'fulfilled' ? (offSettled.value as OpenFoodFactsResponse | null) : null;
    const pricesData = pricesSettled.status === 'fulfilled' ? pricesSettled.value : null;

    const { priceInfo, fallbackProduct } = extractBestIdrPriceFromOpenPrices(pricesData);

    const p = offData?.status === 1 ? offData.product : undefined;
    const rawName = (p?.product_name_id || p?.product_name || '').trim();
    const qty = (p?.quantity || '').trim();
    const shouldAppendQty = rawName && qty && !rawName.toLowerCase().includes(qty.toLowerCase());
    const offName = rawName ? (shouldAppendQty ? `${rawName} ${qty}` : rawName) : '';

    const displayName = offName || fallbackProduct?.name || '';
    const brand = p?.brands?.split(',')[0]?.trim() || fallbackProduct?.brand;
    const imageUrl = p?.image_small_url || fallbackProduct?.imageUrl;
    const category = inferCategoryFromProductInfo(
      p?.categories_tags ?? fallbackProduct?.categoriesTags,
      p?.categories,
      displayName
    );

    if (displayName || priceInfo) {
      return {
        source: 'online',
        onlinePriceInfo: priceInfo ?? undefined,
        product: {
          barcode,
          name: displayName,
          brand,
          price: priceInfo?.price ?? 0,
          imageUrl,
          category,
        },
      };
    }
  } catch {
    // Graceful fallback to manual entry when offline or timed out
  } finally {
    clearTimeout(timeoutId);
  }

  return {
    source: 'none',
    product: { barcode, name: '', price: 0, category: 'Lainnya' },
  };
}
