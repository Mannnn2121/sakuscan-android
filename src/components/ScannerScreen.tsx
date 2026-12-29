import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../context/StoreContext';
import { lookupProductByBarcode } from '../services/productLookup';
import { colors, radius, shadow } from '../theme/tokens';
import type { LookupResult } from '../types/models';
import { triggerLightHaptic } from '../utils/haptics';
import { formatRupiah } from '../utils/pricing';
import { ManualBarcodeModal } from './ManualBarcodeModal';
import { ScannedItemSheet, type ScannedItemConfirmPayload } from './ScannedItemSheet';
import { StoreSelectorModal } from './StoreSelectorModal';

const BARCODE_TYPES: Array<'ean13' | 'ean8' | 'upc_a' | 'upc_e' | 'code128' | 'code39' | 'itf14'> = [
  'ean13',
  'ean8',
  'upc_a',
  'upc_e',
  'code128',
  'code39',
  'itf14',
];

interface ScannerScreenProps {
  isActive: boolean;
  onOpenCart: () => void;
}

export function ScannerScreen({ isActive, onOpenCart }: ScannerScreenProps) {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const {
    catalog,
    cart,
    cartSummary,
    activeStore,
    activeStoreId,
    addToCart,
    upsertCatalogProduct,
  } = useStore();

  const [torchOn, setTorchOn] = useState(false);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [storeModalOpen, setStoreModalOpen] = useState(false);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [activeBarcode, setActiveBarcode] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResult, setLookupResult] = useState<LookupResult | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const scanLockedRef = useRef(false);
  const cooldownTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lookupSeqRef = useRef(0);

  useEffect(() => {
    return () => {
      if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isActive) {
      setTorchOn(false);
    }
  }, [isActive]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 2200);
  }, []);

  const releaseScanLockWithCooldown = useCallback(() => {
    if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
    cooldownTimerRef.current = setTimeout(() => {
      scanLockedRef.current = false;
    }, 700);
  }, []);

  const startLookup = useCallback(
    async (rawCode: string) => {
      const barcode = rawCode.trim();
      if (!barcode) return;

      scanLockedRef.current = true;
      const reqId = ++lookupSeqRef.current;

      setActiveBarcode(barcode);
      setLookupResult(null);
      setLookupLoading(true);
      setSheetOpen(true);

      const result = await lookupProductByBarcode(barcode, catalog, activeStoreId);
      if (reqId !== lookupSeqRef.current) return;

      setLookupResult(result);
      setLookupLoading(false);
    },
    [catalog, activeStoreId]
  );

  const handleBarcodeScanned = useCallback(
    (result: BarcodeScanningResult) => {
      if (!isActive || scanLockedRef.current || sheetOpen || manualModalOpen || storeModalOpen) return;
      const code = result.data?.trim();
      if (!code) return;
      triggerLightHaptic();
      void startLookup(code);
    },
    [isActive, sheetOpen, manualModalOpen, storeModalOpen, startLookup]
  );

  const handleCloseSheet = useCallback(() => {
    lookupSeqRef.current += 1;
    setSheetOpen(false);
    setLookupLoading(false);
    releaseScanLockWithCooldown();
  }, [releaseScanLockWithCooldown]);

  const handleConfirmAdd = useCallback(
    (payload: ScannedItemConfirmPayload) => {
      if (payload.barcode) {
        upsertCatalogProduct({
          barcode: payload.barcode,
          name: payload.name,
          brand: payload.brand,
          imageUrl: payload.imageUrl,
          category: payload.category,
          price: payload.originalPrice,
          isSeed: false,
        });
      }

      addToCart({
        barcode: payload.barcode,
        name: payload.name,
        brand: payload.brand,
        imageUrl: payload.imageUrl,
        category: payload.category,
        originalPrice: payload.originalPrice,
        discountMode: payload.discountMode,
        discountPercent: payload.discountPercent,
        customPrice: payload.customPrice,
        quantity: payload.quantity,
      });

      setSheetOpen(false);
      showToast(`${payload.name} masuk keranjang`);
      releaseScanLockWithCooldown();
    },
    [addToCart, upsertCatalogProduct, showToast, releaseScanLockWithCooldown]
  );

  const existingCartQty = cart.find((item) => item.barcode === activeBarcode)?.quantity ?? 0;

  const renderPermissionFallback = () => {
    if (!permission) {
      return (
        <View style={[styles.fallbackContainer, { paddingTop: insets.top + 24 }]}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.fallbackSub}>Menyiapkan kamera...</Text>
        </View>
      );
    }

    return (
      <View style={[styles.fallbackContainer, { paddingTop: insets.top + 20 }]}>
        <View style={styles.brandRow}>
          <View style={styles.brandIconWrap}>
            <Ionicons name="scan" size={20} color={colors.white} />
          </View>
          <Text style={styles.brandTitleLight}>SakuScan</Text>
        </View>

        <View style={[styles.permissionCard, shadow.card]}>
          <View style={styles.permIconCircle}>
            <Ionicons name="camera-outline" size={34} color={colors.primary} />
          </View>
          <Text style={styles.permTitle}>Izin Kamera Diperlukan</Text>
          <Text style={styles.permDesc}>
            Aktifkan kamera agar kamu bisa langsung memindai barcode barang di rak toko tanpa harus ke kasir.
          </Text>
          <Pressable
            onPress={() => {
              triggerLightHaptic();
              void requestPermission();
            }}
            style={({ pressed }) => [styles.permPrimaryBtn, pressed && styles.pressed]}
          >
            <Ionicons name="camera" size={18} color={colors.white} />
            <Text style={styles.permPrimaryText}>Aktifkan Kamera</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              triggerLightHaptic();
              setManualModalOpen(true);
            }}
            style={({ pressed }) => [styles.permSecondaryBtn, pressed && styles.pressed]}
          >
            <Ionicons name="keypad-outline" size={17} color={colors.primaryDark} />
            <Text style={styles.permSecondaryText}>Input Kode / Coba Contoh</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  const canShowCamera = Boolean(permission?.granted && isActive);

  return (
    <View style={styles.container}>
      {permission?.granted ? (
        <>
          {canShowCamera ? (
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              enableTorch={torchOn}
              barcodeScannerSettings={{ barcodeTypes: BARCODE_TYPES }}
              onBarcodeScanned={handleBarcodeScanned}
            />
          ) : (
            <View style={[StyleSheet.absoluteFill, styles.cameraPausedBg]} />
          )}

          {/* Soft dark scrim framing */}
          <View pointerEvents="none" style={styles.scrimTop} />
          <View pointerEvents="none" style={styles.scrimBottom} />

          {/* Overlay UI */}
          <View style={[styles.overlay, { paddingTop: insets.top + 10 }]}>
            {/* Top Bar */}
            <View style={styles.topBar}>
              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  setStoreModalOpen(true);
                }}
                style={({ pressed }) => [styles.logoPill, pressed && styles.pressed]}
                accessibilityLabel="Pilih toko aktif"
              >
                <View style={[styles.logoDot, { backgroundColor: activeStore.color }]} />
                <Text style={styles.logoText} numberOfLines={1}>
                  {activeStore.name}
                </Text>
                <Ionicons name="chevron-down" size={14} color="rgba(255,255,255,0.85)" />
              </Pressable>

              <View style={styles.topActions}>
                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    setTorchOn((t) => !t);
                  }}
                  style={[styles.topBtn, torchOn && styles.topBtnActive]}
                  accessibilityLabel="Nyalakan lampu flash"
                >
                  <Ionicons
                    name={torchOn ? 'flash' : 'flash-outline'}
                    size={19}
                    color={torchOn ? colors.text : colors.white}
                  />
                </Pressable>

                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    setManualModalOpen(true);
                  }}
                  style={styles.topBtnPill}
                >
                  <Ionicons name="keypad-outline" size={16} color={colors.white} />
                  <Text style={styles.topBtnPillText}>Ketik Kode</Text>
                </Pressable>
              </View>
            </View>

            {/* Toast */}
            {toastMessage ? (
              <View style={styles.toast}>
                <Ionicons name="checkmark-circle" size={17} color={colors.primary} />
                <Text style={styles.toastText} numberOfLines={1}>
                  {toastMessage}
                </Text>
              </View>
            ) : null}

            {/* Viewfinder */}
            <View pointerEvents="none" style={styles.centerZone}>
              <View style={styles.viewfinder}>
                <View style={[styles.corner, styles.cornerTL]} />
                <View style={[styles.corner, styles.cornerTR]} />
                <View style={[styles.corner, styles.cornerBL]} />
                <View style={[styles.corner, styles.cornerBR]} />
                <View style={styles.scanLine} />
              </View>
              <View style={styles.captionPill}>
                <Text style={styles.captionText}>Arahkan kamera ke barcode produk</Text>
              </View>
            </View>

            {/* Bottom Controls */}
            <View style={styles.bottomZone}>
              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  setManualModalOpen(true);
                }}
                style={({ pressed }) => [styles.samplePill, pressed && styles.pressed]}
              >
                <Ionicons name="sparkles-outline" size={16} color={colors.text} />
                <Text style={styles.samplePillText}>Coba Scan Contoh</Text>
              </Pressable>

              {cartSummary.totalQuantity > 0 && (
                <Pressable
                  onPress={() => {
                    triggerLightHaptic();
                    onOpenCart();
                  }}
                  style={({ pressed }) => [styles.miniCart, shadow.floating, pressed && styles.pressed]}
                >
                  <View style={styles.miniCartLeft}>
                    <View style={styles.miniCartBadge}>
                      <Text style={styles.miniCartBadgeText}>{cartSummary.totalQuantity}</Text>
                    </View>
                    <View>
                      <Text style={styles.miniCartLabel}>Estimasi Belanja</Text>
                      <View style={styles.miniCartTotalRow}>
                        <Text style={styles.miniCartTotal}>{formatRupiah(cartSummary.totalFinal)}</Text>
                        {cartSummary.totalSavings > 0 && (
                          <View style={styles.miniSavePill}>
                            <Text style={styles.miniSaveText}>
                              Hemat {formatRupiah(cartSummary.totalSavings)}
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </View>
                  <View style={styles.miniCartCta}>
                    <Text style={styles.miniCartCtaText}>Keranjang</Text>
                    <Ionicons name="arrow-forward" size={15} color={colors.white} />
                  </View>
                </Pressable>
              )}
            </View>
          </View>
        </>
      ) : (
        renderPermissionFallback()
      )}

      {/* Floating Mini Cart on permission fallback too */}
      {!permission?.granted && cartSummary.totalQuantity > 0 && (
        <View style={styles.fallbackMiniCartWrap}>
          <Pressable
            onPress={() => {
              triggerLightHaptic();
              onOpenCart();
            }}
            style={[styles.miniCart, shadow.floating]}
          >
            <View style={styles.miniCartLeft}>
              <View style={styles.miniCartBadge}>
                <Text style={styles.miniCartBadgeText}>{cartSummary.totalQuantity}</Text>
              </View>
              <View>
                <Text style={styles.miniCartLabel}>Estimasi Belanja</Text>
                <Text style={styles.miniCartTotal}>{formatRupiah(cartSummary.totalFinal)}</Text>
              </View>
            </View>
            <View style={styles.miniCartCta}>
              <Text style={styles.miniCartCtaText}>Keranjang</Text>
              <Ionicons name="arrow-forward" size={15} color={colors.white} />
            </View>
          </Pressable>
        </View>
      )}

      <ManualBarcodeModal
        visible={manualModalOpen}
        onClose={() => setManualModalOpen(false)}
        onSubmitBarcode={(code) => {
          void startLookup(code);
        }}
      />

      <ScannedItemSheet
        visible={sheetOpen}
        barcode={activeBarcode}
        loading={lookupLoading}
        lookupResult={lookupResult}
        existingCartQty={existingCartQty}
        activeStore={activeStore}
        onClose={handleCloseSheet}
        onConfirmAdd={handleConfirmAdd}
      />

      <StoreSelectorModal
        visible={storeModalOpen}
        onClose={() => setStoreModalOpen(false)}
      />
    </View>
  );
}

const CORNER_SIZE = 28;
const CORNER_THICKNESS = 4;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1C1917',
  },
  cameraPausedBg: {
    backgroundColor: '#1C1917',
  },
  scrimTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 150,
    backgroundColor: 'rgba(28,25,23,0.42)',
  },
  scrimBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 210,
    backgroundColor: 'rgba(28,25,23,0.48)',
  },
  overlay: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 16,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  logoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(28,25,23,0.68)',
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: radius.pill,
    maxWidth: 170,
  },
  logoDot: {
    width: 10,
    height: 10,
    borderRadius: radius.pill,
    backgroundColor: '#4ADE80',
  },
  logoText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.white,
    letterSpacing: 0.1,
    flexShrink: 1,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  topBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(28,25,23,0.62)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBtnActive: {
    backgroundColor: '#FDE047',
  },
  topBtnPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(28,25,23,0.62)',
  },
  topBtnPillText: {
    color: colors.white,
    fontSize: 13,
    fontWeight: '600',
  },
  toast: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.pill,
    marginTop: 8,
    maxWidth: '92%',
  },
  toastText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
  centerZone: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  viewfinder: {
    width: 268,
    height: 176,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  corner: {
    position: 'absolute',
    width: CORNER_SIZE,
    height: CORNER_SIZE,
    borderColor: '#FFFFFF',
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: CORNER_THICKNESS,
    borderLeftWidth: CORNER_THICKNESS,
    borderTopLeftRadius: 16,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
    borderTopRightRadius: 16,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: CORNER_THICKNESS,
    borderLeftWidth: CORNER_THICKNESS,
    borderBottomLeftRadius: 16,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
    borderBottomRightRadius: 16,
  },
  scanLine: {
    width: '82%',
    height: 2,
    borderRadius: 2,
    backgroundColor: 'rgba(74, 222, 128, 0.9)',
  },
  captionPill: {
    backgroundColor: 'rgba(28,25,23,0.62)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  captionText: {
    color: colors.white,
    fontSize: 13,
    fontWeight: '500',
  },
  bottomZone: {
    gap: 12,
    alignItems: 'center',
  },
  samplePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.94)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.pill,
  },
  samplePillText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  miniCart: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  miniCartLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
  },
  miniCartBadge: {
    minWidth: 34,
    height: 34,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  miniCartBadgeText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primaryDark,
    fontVariant: ['tabular-nums'],
  },
  miniCartLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  miniCartTotalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 1,
  },
  miniCartTotal: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  miniSavePill: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accentBorder,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  miniSaveText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.accentDark,
    fontVariant: ['tabular-nums'],
  },
  miniCartCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.primary,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: radius.md,
  },
  miniCartCtaText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.white,
  },
  fallbackContainer: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingHorizontal: 22,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitleLight: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
  },
  permissionCard: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  permIconCircle: {
    width: 68,
    height: 68,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  permTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  permDesc: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 6,
  },
  permPrimaryBtn: {
    width: '100%',
    height: 50,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  permPrimaryText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
  },
  permSecondaryBtn: {
    width: '100%',
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  permSecondaryText: {
    color: colors.primaryDark,
    fontSize: 14,
    fontWeight: '700',
  },
  fallbackSub: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  fallbackMiniCartWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 16,
  },
  pressed: {
    opacity: 0.85,
  },
});
