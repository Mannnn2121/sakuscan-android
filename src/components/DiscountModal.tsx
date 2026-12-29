import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius } from '../theme/tokens';
import type { CartItem, DiscountMode } from '../types/models';
import { triggerLightHaptic, triggerSelectionHaptic, triggerSuccessHaptic } from '../utils/haptics';
import {
  computeItemPricing,
  formatDigits,
  formatPercentLabel,
  formatRupiah,
  parsePercentInput,
  parseRupiahInput,
} from '../utils/pricing';
import { PriceTagScannerModal } from './PriceTagScannerModal';

const QUICK_PERCENTS = [5, 10, 15, 20, 25, 30, 50];

interface DiscountModalProps {
  visible: boolean;
  item: CartItem | null;
  activeStoreName?: string;
  onClose: () => void;
  onSave: (
    itemId: string,
    payload: {
      originalPrice: number;
      discountMode: DiscountMode;
      discountPercent: number;
      customPrice: number | null;
      saveBaseToCatalog: boolean;
    }
  ) => void;
}

export function DiscountModal({
  visible,
  item,
  activeStoreName = 'Umum',
  onClose,
  onSave,
}: DiscountModalProps) {
  const insets = useSafeAreaInsets();
  const [basePriceText, setBasePriceText] = useState('');
  const [activeTab, setActiveTab] = useState<'percent' | 'custom_price'>('percent');
  const [percentText, setPercentText] = useState('');
  const [customPriceText, setCustomPriceText] = useState('');
  const [saveToCatalog, setSaveToCatalog] = useState(false);
  const [userTouchedToggle, setUserTouchedToggle] = useState(false);
  const [ocrTarget, setOcrTarget] = useState<'base' | 'custom_price' | null>(null);

  useEffect(() => {
    if (!visible || !item) return;
    setBasePriceText(item.originalPrice > 0 ? formatDigits(item.originalPrice) : '');
    setUserTouchedToggle(false);
    setSaveToCatalog(false);

    if (item.discountMode === 'custom_price') {
      setActiveTab('custom_price');
      setCustomPriceText(
        item.customPrice !== null && item.customPrice >= 0 ? formatDigits(item.customPrice) : ''
      );
      setPercentText('');
    } else if (item.discountMode === 'percent') {
      setActiveTab('percent');
      setPercentText(item.discountPercent > 0 ? String(item.discountPercent).replace('.', ',') : '');
      setCustomPriceText('');
    } else {
      setActiveTab('percent');
      setPercentText('');
      setCustomPriceText('');
    }
  }, [visible, item]);

  const parsedBasePrice = parseRupiahInput(basePriceText);
  const parsedPercent = parsePercentInput(percentText);
  const hasCustomPriceText = customPriceText.trim().length > 0;
  const parsedCustomPrice = parseRupiahInput(customPriceText);

  const effectiveMode: DiscountMode = useMemo(() => {
    if (activeTab === 'percent' && parsedPercent > 0) return 'percent';
    if (activeTab === 'custom_price' && hasCustomPriceText) return 'custom_price';
    return 'none';
  }, [activeTab, parsedPercent, hasCustomPriceText]);

  const preview = useMemo(
    () =>
      computeItemPricing({
        originalPrice: parsedBasePrice,
        discountMode: effectiveMode,
        discountPercent: parsedPercent,
        customPrice: effectiveMode === 'custom_price' ? parsedCustomPrice : null,
        quantity: item?.quantity ?? 1,
      }),
    [parsedBasePrice, effectiveMode, parsedPercent, parsedCustomPrice, item?.quantity]
  );

  const baseChanged = Boolean(item && parsedBasePrice !== item.originalPrice);

  useEffect(() => {
    if (!item || userTouchedToggle) return;
    setSaveToCatalog(baseChanged && Boolean(item.barcode));
  }, [baseChanged, item, userTouchedToggle]);

  if (!item) return null;

  const handleBasePriceChange = (raw: string) => {
    const val = parseRupiahInput(raw);
    setBasePriceText(val > 0 ? formatDigits(val) : '');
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

  const handleClearDiscount = () => {
    triggerLightHaptic();
    setPercentText('');
    setCustomPriceText('');
  };

  const handleSave = () => {
    triggerSuccessHaptic();
    onSave(item.id, {
      originalPrice: parsedBasePrice,
      discountMode: effectiveMode,
      discountPercent: effectiveMode === 'percent' ? parsedPercent : 0,
      customPrice: effectiveMode === 'custom_price' ? parsedCustomPrice : null,
      saveBaseToCatalog: Boolean(item.barcode) && saveToCatalog,
    });
    onClose();
  };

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
            <View style={styles.headerText}>
              <Text style={styles.title}>Atur Harga & Diskon</Text>
              <Text style={styles.subtitle} numberOfLines={2}>
                {item.name}
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={10}>
              <Ionicons name="close" size={20} color={colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}
          >
            {/* Harga Normal */}
            <View style={styles.section}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Harga Normal Barang (Rp)</Text>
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
                  value={basePriceText}
                  onChangeText={handleBasePriceChange}
                  placeholder="0"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="number-pad"
                  style={styles.currencyInput}
                />
              </View>
            </View>

            {/* Segmented Toggle */}
            <View style={styles.section}>
              <Text style={styles.label}>Pilih Cara Atur Diskon</Text>
              <View style={styles.segmentWrap}>
                <Pressable
                  onPress={() => {
                    triggerSelectionHaptic();
                    setActiveTab('percent');
                  }}
                  style={[styles.segmentBtn, activeTab === 'percent' && styles.segmentBtnActive]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      activeTab === 'percent' && styles.segmentTextActive,
                    ]}
                  >
                    Diskon Persen (%)
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    triggerSelectionHaptic();
                    setActiveTab('custom_price');
                  }}
                  style={[
                    styles.segmentBtn,
                    activeTab === 'custom_price' && styles.segmentBtnActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      activeTab === 'custom_price' && styles.segmentTextActive,
                    ]}
                  >
                    Harga Diskon / Toko (Rp)
                  </Text>
                </Pressable>
              </View>

              {activeTab === 'percent' ? (
                <View style={styles.modeBody}>
                  <View style={styles.percentWrap}>
                    <TextInput
                      value={percentText}
                      onChangeText={setPercentText}
                      placeholder="Ketik persen, misal 15 atau 12,5"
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
                </View>
              ) : (
                <View style={styles.modeBody}>
                  <View style={styles.promoInputRow}>
                    <View style={[styles.currencyWrapOrange, { flex: 1 }]}>
                      <Text style={styles.currencyPrefixOrange}>Rp</Text>
                      <TextInput
                        value={customPriceText}
                        onChangeText={handleCustomPriceChange}
                        placeholder="Samakan dengan harga di rak"
                        placeholderTextColor={colors.textMuted}
                        keyboardType="number-pad"
                        style={styles.currencyInput}
                      />
                    </View>
                    <Pressable
                      onPress={() => {
                        triggerLightHaptic();
                        setOcrTarget('custom_price');
                      }}
                      style={({ pressed }) => [styles.ocrBtnOrange, pressed && styles.btnPressed]}
                    >
                      <Ionicons name="camera-outline" size={18} color={colors.accentDark} />
                    </Pressable>
                  </View>
                  {hasCustomPriceText && preview.hasDiscount && (
                    <Text style={styles.liveNoteGood}>
                      Hemat {formatRupiah(preview.unitDiscountAmount)} (
                      {formatPercentLabel(preview.effectiveDiscountPercent)}%) per barang
                    </Text>
                  )}
                  {hasCustomPriceText && preview.isPriceRaised && (
                    <Text style={styles.liveNoteWarn}>
                      Harga toko lebih tinggi {formatRupiah(preview.unitFinalPrice - preview.unitOriginalPrice)}{' '}
                      dari harga normal.
                    </Text>
                  )}
                </View>
              )}
            </View>

            {/* Live Preview */}
            <View style={styles.previewCard}>
              <View style={styles.previewRow}>
                <Text style={styles.previewLabel}>Harga Asli</Text>
                <Text
                  style={[
                    styles.previewValue,
                    preview.hasDiscount && styles.previewStrikethrough,
                  ]}
                >
                  {formatRupiah(preview.unitOriginalPrice)}
                </Text>
              </View>
              <View style={styles.previewRow}>
                <Text style={styles.previewLabel}>Potongan / pcs</Text>
                <Text style={[styles.previewValue, preview.hasDiscount && styles.previewDiscount]}>
                  {preview.hasDiscount
                    ? `-${formatRupiah(preview.unitDiscountAmount)} (${formatPercentLabel(
                        preview.effectiveDiscountPercent
                      )}%)`
                    : 'Rp 0'}
                </Text>
              </View>
              <View style={styles.previewRow}>
                <Text style={styles.previewLabel}>Harga per pcs</Text>
                <Text style={styles.previewValueStrong}>{formatRupiah(preview.unitFinalPrice)}</Text>
              </View>
              <View style={styles.previewDivider} />
              <View style={styles.previewRow}>
                <Text style={styles.previewTotalLabel}>Subtotal (× {item.quantity})</Text>
                <Text style={styles.previewTotalValue}>{formatRupiah(preview.subtotalFinal)}</Text>
              </View>
            </View>

            {item.barcode ? (
              <View style={styles.switchRow}>
                <View style={styles.switchTextWrap}>
                  <Text style={styles.switchTitle}>Simpan harga normal ke {activeStoreName}</Text>
                  <Text style={styles.switchSub}>
                    Supaya scan berikutnya di {activeStoreName} memakai harga normal ini
                  </Text>
                </View>
                <Switch
                  value={saveToCatalog}
                  onValueChange={(val) => {
                    setUserTouchedToggle(true);
                    setSaveToCatalog(val);
                  }}
                  trackColor={{ false: colors.borderStrong, true: colors.primaryBorder }}
                  thumbColor={saveToCatalog ? colors.primary : colors.white}
                />
              </View>
            ) : null}

            {/* Actions */}
            <View style={styles.actionsRow}>
              <Pressable
                onPress={handleClearDiscount}
                style={({ pressed }) => [styles.secondaryBtn, pressed && styles.btnPressed]}
              >
                <Text style={styles.secondaryBtnText}>Hapus Diskon</Text>
              </Pressable>
              <Pressable
                onPress={handleSave}
                style={({ pressed }) => [styles.primaryBtn, pressed && styles.btnPressed]}
              >
                <Text style={styles.primaryBtnText}>Simpan Harga</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>

      <PriceTagScannerModal
        visible={ocrTarget !== null}
        title={ocrTarget === 'custom_price' ? 'Scan Harga Promo Toko' : 'Scan Harga Normal Rak'}
        onClose={() => setOcrTarget(null)}
        onSelectPrice={(price) => {
          if (ocrTarget === 'custom_price') {
            setCustomPriceText(formatDigits(price));
          } else {
            setBasePriceText(formatDigits(price));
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
    gap: 12,
    marginBottom: 14,
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.text,
  },
  subtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    gap: 16,
    paddingBottom: 8,
  },
  section: {
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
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
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  ocrBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  promoInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ocrBtnOrange: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.accentSoft,
    borderWidth: 1.5,
    borderColor: colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  currencyWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    height: 50,
  },
  currencyWrapOrange: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.accentSoft,
    borderWidth: 1.5,
    borderColor: colors.accentBorder,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    height: 52,
  },
  currencyPrefix: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textSecondary,
    marginRight: 8,
  },
  currencyPrefixOrange: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.accentDark,
    marginRight: 8,
  },
  currencyInput: {
    flex: 1,
    fontSize: 19,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: colors.white,
    shadowColor: '#1C1917',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    textAlign: 'center',
  },
  segmentTextActive: {
    color: colors.accentDark,
    fontWeight: '700',
  },
  modeBody: {
    gap: 10,
  },
  percentWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.accentSoft,
    borderWidth: 1.5,
    borderColor: colors.accentBorder,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    height: 52,
  },
  percentInput: {
    flex: 1,
    fontSize: 19,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  percentSuffix: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.accent,
    marginLeft: 8,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  chipTextActive: {
    color: colors.white,
  },
  liveNoteGood: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primaryDark,
    fontVariant: ['tabular-nums'],
  },
  liveNoteWarn: {
    fontSize: 13,
    color: colors.accentDark,
    fontVariant: ['tabular-nums'],
  },
  previewCard: {
    backgroundColor: colors.bg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 8,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  previewLabel: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  previewValue: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  previewStrikethrough: {
    textDecorationLine: 'line-through',
    color: colors.textMuted,
  },
  previewDiscount: {
    color: colors.accentDark,
  },
  previewValueStrong: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  previewDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 2,
  },
  previewTotalLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  previewTotalValue: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.primaryDark,
    fontVariant: ['tabular-nums'],
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 4,
  },
  switchTextWrap: {
    flex: 1,
  },
  switchTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  switchSub: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  secondaryBtn: {
    paddingHorizontal: 16,
    height: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  primaryBtn: {
    flex: 1,
    height: 50,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.white,
  },
  btnPressed: {
    opacity: 0.86,
  },
});
