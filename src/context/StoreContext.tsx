import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { buildSeedCatalogMap, SEED_VERSION } from '../data/seedProducts';
import type {
  CartItem,
  CartSummary,
  CatalogProduct,
  DiscountMode,
  StoreProfile,
} from '../types/models';
import { computeCartSummary } from '../utils/pricing';
import {
  CUSTOM_STORE_COLORS,
  DEFAULT_STORES,
  DEFAULT_STORE_ID,
  makeStoreId,
} from '../utils/storePrices';

const CATALOG_KEY = '@sakuscan/catalog_v1';
const CART_KEY = '@sakuscan/cart_v1';
const STORES_KEY = '@sakuscan/stores_v1';
const ACTIVE_STORE_KEY = '@sakuscan/active_store_v1';
const SEED_VERSION_KEY = '@sakuscan/seed_version_v2';

export interface AddToCartInput {
  barcode: string;
  name: string;
  brand?: string;
  imageUrl?: string;
  category?: string;
  originalPrice: number;
  discountMode?: DiscountMode;
  discountPercent?: number;
  customPrice?: number | null;
  quantity?: number;
}

export interface UpdateCartPricingInput {
  originalPrice: number;
  discountMode: DiscountMode;
  discountPercent: number;
  customPrice: number | null;
  saveBaseToCatalog?: boolean;
}

interface StoreContextValue {
  hydrated: boolean;
  stores: StoreProfile[];
  activeStoreId: string;
  activeStore: StoreProfile;
  setActiveStoreId: (id: string) => void;
  addStoreProfile: (name: string) => StoreProfile | null;
  deleteStoreProfile: (id: string) => void;
  catalog: Record<string, CatalogProduct>;
  catalogList: CatalogProduct[];
  cart: CartItem[];
  cartSummary: CartSummary;
  upsertCatalogProduct: (
    product: Omit<CatalogProduct, 'updatedAt'>,
    storeIdOverride?: string
  ) => void;
  deleteCatalogProduct: (barcode: string) => void;
  resetSeedCatalog: () => void;
  addToCart: (input: AddToCartInput) => void;
  updateCartItemQuantity: (id: string, nextQuantity: number) => void;
  updateCartItemPricing: (id: string, pricing: UpdateCartPricingInput) => void;
  removeCartItem: (id: string) => void;
  clearCart: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function makeCartItemId(): string {
  return `item_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function mergeBuiltInStores(saved: StoreProfile[]): StoreProfile[] {
  const customOnly = saved.filter(
    (s) => !DEFAULT_STORES.some((d) => d.id === s.id)
  );
  return [...DEFAULT_STORES, ...customOnly];
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [stores, setStores] = useState<StoreProfile[]>(DEFAULT_STORES);
  const [activeStoreId, setActiveStoreIdState] = useState<string>(DEFAULT_STORE_ID);
  const [catalog, setCatalog] = useState<Record<string, CatalogProduct>>(() =>
    buildSeedCatalogMap()
  );
  const [cart, setCart] = useState<CartItem[]>([]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [savedCatalogRaw, savedCartRaw, savedStoresRaw, savedActiveStore, savedSeedVer] =
          await Promise.all([
            AsyncStorage.getItem(CATALOG_KEY),
            AsyncStorage.getItem(CART_KEY),
            AsyncStorage.getItem(STORES_KEY),
            AsyncStorage.getItem(ACTIVE_STORE_KEY),
            AsyncStorage.getItem(SEED_VERSION_KEY),
          ]);

        if (!active) return;

        if (savedCatalogRaw !== null) {
          const parsed = JSON.parse(savedCatalogRaw) as Record<string, CatalogProduct>;
          if (parsed && typeof parsed === 'object') {
            if (savedSeedVer !== String(SEED_VERSION)) {
              const seedMap = buildSeedCatalogMap();
              const merged: Record<string, CatalogProduct> = { ...parsed };
              for (const [code, seedItem] of Object.entries(seedMap)) {
                if (!(code in merged)) {
                  merged[code] = seedItem;
                } else if (code === '8998866200578' && merged[code]?.isSeed) {
                  // Fix old seed mapping without touching user-edited items
                  merged[code] = seedItem;
                }
              }
              setCatalog(merged);
              await Promise.all([
                AsyncStorage.setItem(CATALOG_KEY, JSON.stringify(merged)),
                AsyncStorage.setItem(SEED_VERSION_KEY, String(SEED_VERSION)),
              ]);
            } else {
              setCatalog(parsed);
            }
          }
        } else {
          const seeded = buildSeedCatalogMap();
          setCatalog(seeded);
          await Promise.all([
            AsyncStorage.setItem(CATALOG_KEY, JSON.stringify(seeded)),
            AsyncStorage.setItem(SEED_VERSION_KEY, String(SEED_VERSION)),
          ]);
        }

        if (savedCartRaw !== null) {
          const parsedCart = JSON.parse(savedCartRaw) as CartItem[];
          if (Array.isArray(parsedCart)) {
            setCart(parsedCart);
          }
        }

        let resolvedStores = DEFAULT_STORES;
        if (savedStoresRaw !== null) {
          const parsedStores = JSON.parse(savedStoresRaw) as StoreProfile[];
          if (Array.isArray(parsedStores)) {
            resolvedStores = mergeBuiltInStores(parsedStores);
            setStores(resolvedStores);
          }
        }

        if (
          savedActiveStore &&
          resolvedStores.some((s) => s.id === savedActiveStore)
        ) {
          setActiveStoreIdState(savedActiveStore);
        }
      } catch {
        // Keep in-memory defaults if storage is unavailable
      } finally {
        if (active) setHydrated(true);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    void AsyncStorage.setItem(CATALOG_KEY, JSON.stringify(catalog)).catch(() => {});
  }, [catalog, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    void AsyncStorage.setItem(CART_KEY, JSON.stringify(cart)).catch(() => {});
  }, [cart, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    void AsyncStorage.setItem(STORES_KEY, JSON.stringify(stores)).catch(() => {});
  }, [stores, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    void AsyncStorage.setItem(ACTIVE_STORE_KEY, activeStoreId).catch(() => {});
  }, [activeStoreId, hydrated]);

  const setActiveStoreId = useCallback(
    (id: string) => {
      if (stores.some((s) => s.id === id)) {
        setActiveStoreIdState(id);
      }
    },
    [stores]
  );

  const addStoreProfile = useCallback(
    (rawName: string): StoreProfile | null => {
      const cleanName = rawName.trim();
      if (!cleanName) return null;

      const existing = stores.find(
        (s) => s.name.toLowerCase() === cleanName.toLowerCase()
      );
      if (existing) {
        setActiveStoreIdState(existing.id);
        return existing;
      }

      const colorIndex = stores.filter((s) => !s.isBuiltIn).length % CUSTOM_STORE_COLORS.length;
      const newStore: StoreProfile = {
        id: makeStoreId(cleanName),
        name: cleanName,
        color: CUSTOM_STORE_COLORS[colorIndex],
        isBuiltIn: false,
      };
      setStores((prev) => [...prev, newStore]);
      setActiveStoreIdState(newStore.id);
      return newStore;
    },
    [stores]
  );

  const deleteStoreProfile = useCallback((id: string) => {
    setStores((prev) => {
      const target = prev.find((s) => s.id === id);
      if (!target || target.isBuiltIn) return prev;
      return prev.filter((s) => s.id !== id);
    });
    setActiveStoreIdState((prevId) => (prevId === id ? DEFAULT_STORE_ID : prevId));
  }, []);

  const activeStore = useMemo(() => {
    return stores.find((s) => s.id === activeStoreId) ?? DEFAULT_STORES[0];
  }, [stores, activeStoreId]);

  const upsertCatalogProduct = useCallback(
    (product: Omit<CatalogProduct, 'updatedAt'>, storeIdOverride?: string) => {
      const barcode = product.barcode.trim();
      if (!barcode) return;

      const targetStoreId = storeIdOverride || activeStoreId || DEFAULT_STORE_ID;
      const cleanPrice = Math.max(0, Math.round(product.price));
      const now = Date.now();

      setCatalog((prev) => {
        const existing = prev[barcode];
        const nextStorePrices = {
          ...(existing?.storePrices ?? {}),
          ...(product.storePrices ?? {}),
          [targetStoreId]: {
            price: cleanPrice,
            updatedAt: now,
          },
        };

        const basePrice =
          targetStoreId === DEFAULT_STORE_ID || !existing || existing.price <= 0
            ? cleanPrice
            : existing.price;

        const entry: CatalogProduct = {
          ...existing,
          ...product,
          barcode,
          name: product.name.trim(),
          price: basePrice,
          storePrices: nextStorePrices,
          updatedAt: now,
        };

        return {
          ...prev,
          [barcode]: entry,
        };
      });
    },
    [activeStoreId]
  );

  const deleteCatalogProduct = useCallback((barcode: string) => {
    setCatalog((prev) => {
      if (!(barcode in prev)) return prev;
      const next = { ...prev };
      delete next[barcode];
      return next;
    });
  }, []);

  const resetSeedCatalog = useCallback(() => {
    setCatalog((prev) => ({
      ...prev,
      ...buildSeedCatalogMap(),
    }));
  }, []);

  const addToCart = useCallback((input: AddToCartInput) => {
    const barcode = input.barcode.trim();
    const qtyToAdd = Math.max(1, Math.round(input.quantity ?? 1));
    const discountMode: DiscountMode = input.discountMode ?? 'none';
    const discountPercent =
      discountMode === 'percent' ? Math.min(100, Math.max(0, input.discountPercent ?? 0)) : 0;
    const customPrice =
      discountMode === 'custom_price' &&
      input.customPrice !== null &&
      input.customPrice !== undefined
        ? Math.max(0, Math.round(input.customPrice))
        : null;
    const originalPrice = Math.max(0, Math.round(input.originalPrice));

    setCart((prev) => {
      const matchIndex = barcode ? prev.findIndex((item) => item.barcode === barcode) : -1;

      if (matchIndex >= 0) {
        const next = [...prev];
        const existing = next[matchIndex];
        const hasNewDiscount = discountMode !== 'none';
        next[matchIndex] = {
          ...existing,
          name: input.name.trim() || existing.name,
          brand: input.brand ?? existing.brand,
          imageUrl: input.imageUrl ?? existing.imageUrl,
          category: input.category ?? existing.category,
          originalPrice,
          discountMode: hasNewDiscount ? discountMode : existing.discountMode,
          discountPercent: hasNewDiscount ? discountPercent : existing.discountPercent,
          customPrice: hasNewDiscount ? customPrice : existing.customPrice,
          quantity: existing.quantity + qtyToAdd,
        };
        return next;
      }

      const newItem: CartItem = {
        id: makeCartItemId(),
        barcode,
        name: input.name.trim() || 'Barang Tanpa Nama',
        brand: input.brand,
        imageUrl: input.imageUrl,
        category: input.category,
        originalPrice,
        discountMode,
        discountPercent,
        customPrice,
        quantity: qtyToAdd,
        addedAt: Date.now(),
      };
      return [newItem, ...prev];
    });
  }, []);

  const updateCartItemQuantity = useCallback((id: string, nextQuantity: number) => {
    const qty = Math.round(nextQuantity);
    setCart((prev) => {
      if (qty <= 0) {
        return prev.filter((item) => item.id !== id);
      }
      return prev.map((item) => (item.id === id ? { ...item, quantity: qty } : item));
    });
  }, []);

  const updateCartItemPricing = useCallback(
    (id: string, pricing: UpdateCartPricingInput) => {
      const cleanBase = Math.max(0, Math.round(pricing.originalPrice));
      const discountMode = pricing.discountMode;
      const discountPercent =
        discountMode === 'percent' ? Math.min(100, Math.max(0, pricing.discountPercent)) : 0;
      const customPrice =
        discountMode === 'custom_price' && pricing.customPrice !== null
          ? Math.max(0, Math.round(pricing.customPrice))
          : null;

      const targetItem = cart.find((item) => item.id === id);

      setCart((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                originalPrice: cleanBase,
                discountMode,
                discountPercent,
                customPrice,
              }
            : item
        )
      );

      if (pricing.saveBaseToCatalog && targetItem && targetItem.barcode) {
        const targetStoreId = activeStoreId || DEFAULT_STORE_ID;
        const now = Date.now();
        setCatalog((prev) => {
          const existing = prev[targetItem.barcode];
          const nextStorePrices = {
            ...(existing?.storePrices ?? {}),
            [targetStoreId]: {
              price: cleanBase,
              updatedAt: now,
            },
          };
          const basePrice =
            targetStoreId === DEFAULT_STORE_ID || !existing || existing.price <= 0
              ? cleanBase
              : existing.price;

          return {
            ...prev,
            [targetItem.barcode]: {
              barcode: targetItem.barcode,
              name: existing?.name ?? targetItem.name,
              brand: existing?.brand ?? targetItem.brand,
              category: existing?.category ?? targetItem.category,
              imageUrl: existing?.imageUrl ?? targetItem.imageUrl,
              isSeed: false,
              price: basePrice,
              storePrices: nextStorePrices,
              updatedAt: now,
            },
          };
        });
      }
    },
    [cart, activeStoreId]
  );

  const removeCartItem = useCallback((id: string) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const catalogList = useMemo(() => {
    return Object.values(catalog).sort((a, b) => {
      if (Boolean(a.isSeed) !== Boolean(b.isSeed)) {
        return a.isSeed ? 1 : -1;
      }
      return b.updatedAt - a.updatedAt || a.name.localeCompare(b.name);
    });
  }, [catalog]);

  const cartSummary = useMemo(() => computeCartSummary(cart), [cart]);

  const value = useMemo<StoreContextValue>(
    () => ({
      hydrated,
      stores,
      activeStoreId,
      activeStore,
      setActiveStoreId,
      addStoreProfile,
      deleteStoreProfile,
      catalog,
      catalogList,
      cart,
      cartSummary,
      upsertCatalogProduct,
      deleteCatalogProduct,
      resetSeedCatalog,
      addToCart,
      updateCartItemQuantity,
      updateCartItemPricing,
      removeCartItem,
      clearCart,
    }),
    [
      hydrated,
      stores,
      activeStoreId,
      activeStore,
      setActiveStoreId,
      addStoreProfile,
      deleteStoreProfile,
      catalog,
      catalogList,
      cart,
      cartSummary,
      upsertCatalogProduct,
      deleteCatalogProduct,
      resetSeedCatalog,
      addToCart,
      updateCartItemQuantity,
      updateCartItemPricing,
      removeCartItem,
      clearCart,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
