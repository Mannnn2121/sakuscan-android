import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius } from '../theme/tokens';
import type { DiscountMode, LookupResult, StoreProfile } from '../types/models';
import { triggerLightHaptic, triggerSelectionHaptic, triggerSuccessHaptic } from '../utils/haptics';
import {
  normalizeCategory,
  PRODUCT_CATEGORIES,
  type ProductCategory,
} from '../utils/categories';
import {
  computeItemPricing,
  formatDigits,
  formatPercentLabel,
  formatRupiah,
  parsePercentInput,
  parseRupiahInput,
} from '../utils/pricing';
import { openPriceReferenceSearch } from '../utils/webSearch';
import { PriceTagScannerModal } from './PriceTagScannerModal';

const QUICK_PERCENTS = [5, 10, 15, 20, 25, 30, 50];

export interface ScannedItemConfirmPayload {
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
}

interface ScannedItemSheetProps {
  visible: boolean;
  barcode: string;
  loading: boolean;
  lookupResult: LookupResult | null;
  existingCartQty: number;
  activeStore: StoreProfile;
  onClose: () => void;
  onConfirmAdd: (payload: ScannedItemConfirmPayload) => void;
}

export function ScannedItemSheet({
  visible,
  barcode,
  loading,
  lookupResult,
  existingCartQty,
  activeStore,
  onClose,
  onConfirmAdd,
}: ScannedItemSheetProps) {
  const insets = useSafeAreaInsets();
  const priceInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const [name, setName] = useState('');
  const [priceText, setPriceText] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Lainnya');
  const [quantity, setQuantity] = useState(1);
  const [showDiscount, setShowDiscount] = useState(false);
  const [discountMode, setDiscountMode] = useState<'percent' | 'custom_price'>('percent');
  const [percentText, setPercentText] = useState('');
  const [customPriceText, setCustomPriceText] = useState('');
  const [errorText, setErrorText] = useState('');
  const [ocrTarget, setOcrTarget] = useState<'base' | 'promo' | null>(null);

  useEffect(() => {
    if (!visible || loading) return;
    const prod = lookupResult?.product;
    setName(prod?.name ?? '');
    setPriceText(prod && prod.price > 0 ? formatDigits(prod.price) : '');
    setCategory(normalizeCategory(prod?.category));
    setQuantity(1);
    setShowDiscount(false);
    setDiscountMode('percent');
    setPercentText('');
    setCustomPriceText('');
    setErrorText('');

    if (!prod || prod.price <= 0) {
      const timer = setTimeout(() => {
        priceInputRef.current?.focus();
      }, 260);
      return () => clearTimeout(timer);
    }
  }, [visible, loading, lookupResult]);

  const originalPrice = parseRupiahInput(priceText);
  const parsedPercent = parsePercentInput(percentText);
  const parsedCustomPrice = parseRupiahInput(customPriceText);

  const effectiveDiscountMode: DiscountMode = useMemo(() => {
    if (!showDiscount) return 'none';
    if (discountMode === 'percent' && parsedPercent > 0) return 'percent';
    if (discountMode === 'custom_price' && customPriceText.trim().length > 0) return 'custom_price';
    return 'none';
  }, [showDiscount, discountMode, parsedPercent, customPriceText]);

  const previewPricing = useMemo(
    () =>
      computeItemPricing({
        originalPrice,
        discountMode: effectiveDiscountMode,
        discountPercent: parsedPercent,
        customPrice: effectiveDiscountMode === 'custom_price' ? parsedCustomPrice : null,
        quantity,
      }),
    [originalPrice, effectiveDiscountMode, parsedPercent, parsedCustomPrice, quantity]
  );

  const handlePriceChange = (raw: string) => {
    const val = parseRupiahInput(raw);
    setPriceText(val > 0 ? formatDigits(val) : '');
    if (errorText) setErrorText('');
  };

  const handleCustomPriceChange = (raw: string) => {
    const digits = raw.replace(/\D+/g, '');
    if (!digits) {
      setCustomPriceText('');
      return;
    }
    const val = Number.parseInt(digits, 10);
    setCustomPriceText(Number.isFinite(val) ? formatDigits(val) : '');
  };

  const handleAdd = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorText('Nama barang perlu diisi dulu ya.');
      return;
    }
    if (originalPrice <= 0 && !(effectiveDiscountMode === 'custom_price' && parsedCustomPrice > 0)) {
      setErrorText('Masukkan harga barang supaya total bisa dihitung.');
      priceInputRef.current?.focus();
      return;
    }

    triggerSuccessHaptic();
    onConfirmAdd({
      barcode: barcode.trim(),
      name: trimmedName,
      brand: lookupResult?.product.brand,
      imageUrl: lookupResult?.product.imageUrl,
      category,
      originalPrice: originalPrice > 0 ? originalPrice : parsedCustomPrice,
      discountMode: effectiveDiscountMode,
      discountPercent: effectiveDiscountMode === 'percent' ? parsedPercent : 0,
      customPrice: effectiveDiscountMode === 'custom_price' ? parsedCustomPrice : null,
      quantity,
    });
  };

  const badgeConfig = useMemo(() => {
    if (lookupResult?.source === 'local') {
      if (lookupResult.matchedStore) {
        return {
          label: `Harga ${activeStore.name}`,
          icon: 'checkmark-circle' as const,
          bg: colors.primarySoft,
          border: colors.primaryBorder,
          fg: colors.primaryDark,
        };
      }
      return {
        label: 'Harga Umum (belum disimpan di toko ini)',
        icon: 'storefront-outline' as const,
        bg: colors.accentSoft,
        border: colors.accentBorder,
        fg: colors.accentDark,
      };
    }
    if (lookupResult?.source === 'online') {
      if (lookupResult.onlinePriceInfo) {
        return {
          label: 'Estimasi Internet',
          icon: 'globe' as const,
          bg: colors.primarySoft,
          border: colors.primaryBorder,
          fg: colors.primaryDark,
        };
      }
      return {
        label: 'Ditemukan Online',
        icon: 'globe-outline' as const,
        bg: colors.infoSoft,
        border: colors.infoBorder,
        fg: colors.info,
      };
    }
    return {
      label: 'Produk Baru',
      icon: 'sparkles-outline' as const,
      bg: colors.surfaceMuted,
      border: colors.border,
      fg: colors.textSecondary,
    };
  }, [lookupResult?.source, lookupResult?.matchedStore, lookupResult?.onlinePriceInfo, activeStore.name]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={styles.dismissArea} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
          <View style={styles.handle} />

          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Text style={styles.title}>Hasil Scan</Text>
              <Text style={styles.barcodeText}>{barcode}</Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={10}>
              <Ionicons name="close" size={20} color={colors.textSecondary} />
            </Pressable>
          </View>

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingTitle}>Mencari info produk...</Text>
              <Text style={styles.loadingSub}>Mengecek katalog lokal & database online</Text>
            </View>
          ) : (
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.scrollContent}
            >
              <View style={styles.sourceRow}>
                <View
                  style={[
                    styles.sourceBadge,
                    { backgroundColor: badgeConfig.bg, borderColor: badgeConfig.border },
                  ]}
                >
                  <Ionicons name={badgeConfig.icon} size={14} color={badgeConfig.fg} />
                  <Text style={[styles.sourceText, { color: badgeConfig.fg }]}>
                    {badgeConfig.label}
                  </Text>
                </View>

                {existingCartQty > 0 && (
                  <View style={styles.inCartBadge}>
                    <Ionicons name="cart-outline" size={13} color={colors.accentDark} />
                    <Text style={styles.inCartText}>Sudah ada {existingCartQty} di keranjang</Text>
                  </View>
                )}
              </View>

              {lookupResult?.product.imageUrl ? (
                <View style={styles.thumbRow}>
                  <Image
                    source={{ uri: lookupResult.product.imageUrl }}
                    style={styles.thumb}
                    resizeMode="contain"
                  />
                  <View style={styles.thumbHintWrap}>
                    <Text style={styles.thumbBrand}>
                      {lookupResult.product.brand || 'Produk'}
                    </Text>
                    <Text style={styles.thumbHint}>
                      Silakan cek nama & isi harga sesuai label rak toko.
                    </Text>
                  </View>
                </View>
              ) : null}

              <View style={styles.field}>
                <Text style={styles.label}>Nama Barang</Text>
                <TextInput
                  value={name}
                  onChangeText={(val) => {
                    setName(val);
                    if (errorText) setErrorText('');
                  }}
                  placeholder="Contoh: Susu Kotak Cokelat 250ml"
                  placeholderTextColor={colors.textMuted}
                  style={styles.textInput}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Jenis Barang</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.categoryScroll}
                >
                  {PRODUCT_CATEGORIES.map((cat) => {
                    const selected = category === cat.id;
                    return (
                      <Pressable
                        key={cat.id}
                        onPress={() => {
                          triggerSelectionHaptic();
                          setCategory(cat.id);
                        }}
                        style={[styles.categoryChip, selected && styles.categoryChipActive]}
                      >
                        <Ionicons
                          name={cat.icon as keyof typeof Ionicons.glyphMap}
                          size={13}
                          color={selected ? colors.white : colors.textSecondary}
                        />
                        <Text
                          style={[
                            styles.categoryChipText,
                            selected && styles.categoryChipTextActive,
                          ]}
                        >
                          {cat.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              <View style={styles.field}>
                <View style={styles.labelRow}>
                  <Text style={styles.label}>Harga di {activeStore.name} (Rp)</Text>
                  <Pressable
                    onPress={() => {
                      triggerLightHaptic();
                      setOcrTarget('base');
                    }}
                    style={({ pressed }) => [styles.ocrBtn, pressed && styles.btnPressed]}
                  >
                    <Ionicons name="camera-outline" size={14} color={colors.primaryDark} />
                    <Text style={styles.ocrBtnText}>Scan Harga</Text>
                  </Pressable>
                </View>
                <View style={styles.currencyWrap}>
                  <Text style={styles.currencyPrefix}>Rp</Text>
                  <TextInput
                    ref={priceInputRef}
                    value={priceText}
                    onChangeText={handlePriceChange}
                    placeholder="0"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="number-pad"
                    style={styles.currencyInput}
                  />
                </View>
                {lookupResult?.onlinePriceInfo ? (
                  <Text style={styles.onlinePriceNote}>
                    Harga referensi internet
                    {lookupResult.onlinePriceInfo.storeName || lookupResult.onlinePriceInfo.date
                      ? ` (${[
                          lookupResult.onlinePriceInfo.storeName,
                          lookupResult.onlinePriceInfo.date,
                        ]
                          .filter(Boolean)
                          .join(', ')})`
                      : ''}
                    {' '}— bebas ubah jika beda dengan rak toko.
                  </Text>
                ) : lookupResult?.source === 'online' && originalPrice === 0 ? (
                  <Text style={styles.helperText}>
                    Nama ditemukan online. Foto label harga di rak atau ketik manual agar tersimpan di {activeStore.name}.
                  </Text>
                ) : null}

                <View style={styles.refWrap}>
                  <Text style={styles.refLabel}>Cek referensi harga di web:</Text>
                  <View style={styles.refRow}>
                    <Pressable
                      onPress={() => {
                        triggerLightHaptic();
                        void openPriceReferenceSearch('google', name, barcode);
                      }}
                      style={({ pressed }) => [styles.refChip, pressed && styles.btnPressed]}
                    >
                      <Ionicons name="search-outline" size={13} color={colors.info} />
                      <Text style={styles.refChipText}>Google</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        triggerLightHaptic();
                        void openPriceReferenceSearch('indomaret', name, barcode);
                      }}
                      style={({ pressed }) => [styles.refChip, pressed && styles.btnPressed]}
                    >
                      <Ionicons name="open-outline" size={13} color={colors.info} />
                      <Text style={styles.refChipText}>KlikIndomaret</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        triggerLightHaptic();
                        void openPriceReferenceSearch('alfamart', name, barcode);
                      }}
                      style={({ pressed }) => [styles.refChip, pressed && styles.btnPressed]}
                    >
                      <Ionicons name="open-outline" size={13} color={colors.info} />
                      <Text style={styles.refChipText}>Alfagift</Text>
                    </Pressable>
                  </View>
                </View>
              </View>

              {/* Toggle Diskon */}
              <Pressable
                onPress={() => {
                  triggerSelectionHaptic();
                  setShowDiscount((prev) => !prev);
                }}
                style={[styles.discountToggle, showDiscount && styles.discountToggleActive]}
              >
                <View style={styles.discountToggleLeft}>
                  <Ionicons
                    name="pricetag-outline"
                    size={17}
                    color={showDiscount ? colors.accentDark : colors.accent}
                  />
                  <Text style={styles.discountToggleText}>
                    {showDiscount ? 'Diskon toko aktif' : 'Ada diskon toko?'}
                  </Text>
                </View>
                <Ionicons
                  name={showDiscount ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={colors.accentDark}
                />
              </Pressable>

              {showDiscount && (
                <View style={styles.discountBox}>
                  <View style={styles.segmentWrap}>
                    <Pressable
                      onPress={() => {
                        triggerSelectionHaptic();
                        setDiscountMode('percent');
                      }}
                      style={[
                        styles.segmentBtn,
                        discountMode === 'percent' && styles.segmentBtnActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.segmentText,
                          discountMode === 'percent' && styles.segmentTextActive,
                        ]}
                      >
                        Diskon Persen (%)
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        triggerSelectionHaptic();
                        setDiscountMode('custom_price');
                      }}
                      style={[
                        styles.segmentBtn,
                        discountMode === 'custom_price' && styles.segmentBtnActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.segmentText,
                          discountMode === 'custom_price' && styles.segmentTextActive,
                        ]}
                      >
                        Harga Promo (Rp)
                      </Text>
                    </Pressable>
                  </View>

                  {discountMode === 'percent' ? (
                    <>
                      <View style={styles.percentWrap}>
                        <TextInput
                          value={percentText}
                          onChangeText={setPercentText}
                          placeholder="0"
                          placeholderTextColor={colors.textMuted}
                          keyboardType="decimal-pad"
                          style={styles.percentInput}
                        />
                        <Text style={styles.percentSuffix}>%</Text>
                      </View>
                      <View style={styles.chipRow}>
                        {QUICK_PERCENTS.map((pct) => {
                          const active = parsedPercent === pct;
                          return (
                            <Pressable
                              key={pct}
                              onPress={() => {
                                triggerSelectionHaptic();
                                setPercentText(String(pct));
                              }}
                              style={[styles.chip, active && styles.chipActive]}
                            >
                              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                                {pct}%
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </>
                  ) : (
                    <View style={styles.promoInputRow}>
                      <View style={[styles.currencyWrapSmall, { flex: 1 }]}>
                        <Text style={styles.currencyPrefixSmall}>Rp</Text>
                        <TextInput
                          value={customPriceText}
                          onChangeText={handleCustomPriceChange}
                          placeholder="Ketik harga promo toko"
                          placeholderTextColor={colors.textMuted}
                          keyboardType="number-pad"
                          style={styles.currencyInputSmall}
                        />
                      </View>
                      <Pressable
                        onPress={() => {
                          triggerLightHaptic();
                          setOcrTarget('promo');
                        }}
                        style={({ pressed }) => [styles.ocrBtnPromo, pressed && styles.btnPressed]}
                      >
                        <Ionicons name="camera-outline" size={16} color={colors.accentDark} />
                      </Pressable>
                    </View>
                  )}

                  {previewPricing.hasDiscount && (
                    <Text style={styles.savingHint}>
                      Hemat {formatRupiah(previewPricing.unitDiscountAmount)} / pcs (
                      {formatPercentLabel(previewPricing.effectiveDiscountPercent)}%)
                    </Text>
                  )}
                </View>
              )}

              {/* Quantity */}
              <View style={styles.qtyRow}>
                <Text style={styles.label}>Jumlah Beli</Text>
                <View style={styles.stepper}>
                  <Pressable
                    onPress={() => {
                      triggerSelectionHaptic();
                      setQuantity((q) => Math.max(1, q - 1));
                    }}
                    style={styles.stepperBtn}
                  >
                    <Ionicons name="remove" size={18} color={colors.text} />
                  </Pressable>
                  <Text style={styles.stepperValue}>{quantity}</Text>
                  <Pressable
                    onPress={() => {
                      triggerSelectionHaptic();
                      setQuantity((q) => q + 1);
                    }}
                    style={styles.stepperBtn}
                  >
                    <Ionicons name="add" size={18} color={colors.text} />
                  </Pressable>
                </View>
              </View>

              {errorText ? (
                <View style={styles.errorBox}>
                  <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
                  <Text style={styles.errorText}>{errorText}</Text>
                </View>
              ) : null}

              <Pressable
                onPress={handleAdd}
                style={({ pressed }) => [styles.primaryBtn, pressed && styles.btnPressed]}
              >
                <Ionicons name="cart" size={19} color={colors.white} />
                <Text style={styles.primaryBtnText}>
                  Tambah ke Keranjang • {formatRupiah(previewPricing.subtotalFinal)}
                </Text>
              </Pressable>
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>

      <PriceTagScannerModal
        visible={ocrTarget !== null}
        title={ocrTarget === 'promo' ? 'Scan Harga Promo di Rak' : `Scan Harga di ${activeStore.name}`}
        onClose={() => setOcrTarget(null)}
        onSelectPrice={(price) => {
          if (ocrTarget === 'promo') {
            setCustomPriceText(formatDigits(price));
          } else {
            setPriceText(formatDigits(price));
            if (errorText) setErrorText('');
          }
          setOcrTarget(null);
        }}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: 20,
    paddingTop: 10,
    maxHeight: '90%',
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.borderStrong,
    marginBottom: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  headerLeft: {
    flex: 1,
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.text,
  },
  barcodeText: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 46,
    gap: 10,
  },
  loadingTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
  },
  loadingSub: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  scrollContent: {
    gap: 14,
    paddingBottom: 6,
  },
  sourceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
  },
  sourceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  sourceText: {
    fontSize: 12,
    fontWeight: '600',
  },
  inCartBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.accentSoft,
    borderColor: colors.accentBorder,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  inCartText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.accentDark,
  },
  thumbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  thumb: {
    width: 52,
    height: 52,
    borderRadius: radius.sm,
    backgroundColor: colors.white,
  },
  thumbHintWrap: {
    flex: 1,
  },
  thumbBrand: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  thumbHint: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  textInput: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 15,
    color: colors.text,
  },
  currencyWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg,
    borderWidth: 1.5,
    borderColor: colors.primaryBorder,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    height: 54,
  },
  currencyPrefix: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.primaryDark,
    marginRight: 8,
  },
  currencyInput: {
    flex: 1,
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  helperText: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 17,
  },
  onlinePriceNote: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primaryDark,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
    lineHeight: 17,
  },
  categoryScroll: {
    gap: 6,
    paddingVertical: 2,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  categoryChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  categoryChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  categoryChipTextActive: {
    color: colors.white,
    fontWeight: '700',
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  ocrBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  ocrBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  ocrBtnPromo: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promoInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  refWrap: {
    marginTop: 4,
    gap: 6,
  },
  refLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textMuted,
  },
  refRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  refChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.infoSoft,
    borderWidth: 1,
    borderColor: colors.infoBorder,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  refChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.info,
  },
  discountToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radius.md,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  discountToggleActive: {
    borderColor: colors.accent,
  },
  discountToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  discountToggleText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.accentDark,
  },
  discountBox: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    borderRadius: radius.md,
    padding: 12,
    gap: 10,
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.sm,
    padding: 3,
    gap: 3,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: colors.white,
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  segmentTextActive: {
    color: colors.accentDark,
  },
  percentWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    height: 44,
  },
  percentInput: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  percentSuffix: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.accent,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  chipTextActive: {
    color: colors.white,
  },
  currencyWrapSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    height: 44,
  },
  currencyPrefixSmall: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.accent,
    marginRight: 6,
  },
  currencyInputSmall: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  savingHint: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primaryDark,
    fontVariant: ['tabular-nums'],
  },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    padding: 4,
    gap: 6,
  },
  stepperBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  stepperValue: {
    minWidth: 28,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  errorText: {
    fontSize: 13,
    color: colors.danger,
    flex: 1,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    height: 52,
    marginTop: 2,
  },
  btnPressed: {
    opacity: 0.88,
  },
  primaryBtnText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
