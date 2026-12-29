import React, { useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../context/StoreContext';
import { colors, radius, shadow } from '../theme/tokens';
import type { CartItem } from '../types/models';
import { triggerLightHaptic, triggerSelectionHaptic, triggerSuccessHaptic } from '../utils/haptics';
import {
  computeItemPricing,
  formatDigits,
  formatPercentLabel,
  formatRupiah,
  parseRupiahInput,
} from '../utils/pricing';
import { DiscountModal } from './DiscountModal';
import { StoreSelectorModal } from './StoreSelectorModal';

interface CartScreenProps {
  onGoToScan: () => void;
}

export function CartScreen({ onGoToScan }: CartScreenProps) {
  const insets = useSafeAreaInsets();
  const {
    cart,
    cartSummary,
    activeStore,
    addToCart,
    updateCartItemQuantity,
    updateCartItemPricing,
    removeCartItem,
    clearCart,
  } = useStore();

  const [editingItem, setEditingItem] = useState<CartItem | null>(null);
  const [storeModalOpen, setStoreModalOpen] = useState(false);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualPriceText, setManualPriceText] = useState('');
  const [manualQty, setManualQty] = useState(1);
  const [manualError, setManualError] = useState('');

  const handleConfirmClear = () => {
    if (cart.length === 0) return;
    Alert.alert(
      'Kosongkan Keranjang?',
      'Semua barang yang sudah ditambahkan akan dihapus dari perhitungan ini.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Kosongkan',
          style: 'destructive',
          onPress: () => {
            triggerLightHaptic();
            clearCart();
          },
        },
      ]
    );
  };

  const handleAddManualItem = () => {
    const cleanName = manualName.trim();
    const price = parseRupiahInput(manualPriceText);
    if (!cleanName) {
      setManualError('Isi nama barang dulu ya.');
      return;
    }
    if (price <= 0) {
      setManualError('Masukkan harga barang.');
      return;
    }
    triggerSuccessHaptic();
    addToCart({
      barcode: '',
      name: cleanName,
      originalPrice: price,
      quantity: manualQty,
    });
    setManualName('');
    setManualPriceText('');
    setManualQty(1);
    setManualError('');
    setManualModalOpen(false);
  };

  const renderCartItem = ({ item }: { item: CartItem }) => {
    const pricing = computeItemPricing(item);

    const discountButtonText = pricing.hasDiscount
      ? item.discountMode === 'percent'
        ? `Diskon ${formatPercentLabel(pricing.effectiveDiscountPercent)}% • Ubah`
        : `Promo ${formatRupiah(pricing.unitFinalPrice)} • Ubah`
      : pricing.isPriceRaised
      ? `Harga diubah • Ubah`
      : 'Diskon / Ubah Harga';

    return (
      <View style={[styles.card, shadow.card]}>
        <View style={styles.cardTop}>
          {item.imageUrl ? (
            <Image source={{ uri: item.imageUrl }} style={styles.itemImage} resizeMode="contain" />
          ) : (
            <View style={styles.itemIconBox}>
              <Ionicons name="basket-outline" size={20} color={colors.primaryDark} />
            </View>
          )}

          <View style={styles.itemInfo}>
            <Text style={styles.itemName} numberOfLines={2}>
              {item.name}
            </Text>
            <Text style={styles.itemMeta} numberOfLines={1}>
              {item.brand ? `${item.brand}` : item.barcode ? item.barcode : 'Input manual'}
              {item.brand && item.barcode ? ` • ${item.barcode}` : ''}
            </Text>

            <View style={styles.priceLine}>
              {pricing.hasDiscount && (
                <Text style={styles.unitOld}>{formatRupiah(pricing.unitOriginalPrice)}</Text>
              )}
              <Text style={styles.unitFinal}>{formatRupiah(pricing.unitFinalPrice)}</Text>
              {pricing.hasDiscount && (
                <View style={styles.badgeDiscount}>
                  <Text style={styles.badgeDiscountText}>
                    {item.discountMode === 'percent'
                      ? `-${formatPercentLabel(pricing.effectiveDiscountPercent)}%`
                      : `Promo`}
                  </Text>
                </View>
              )}
              {pricing.isPriceRaised && (
                <View style={styles.badgeRaised}>
                  <Text style={styles.badgeRaisedText}>Harga diubah</Text>
                </View>
              )}
            </View>
          </View>

          <View style={styles.subtotalCol}>
            <Text style={styles.subtotalLabel}>Subtotal</Text>
            <Text style={styles.subtotalValue}>{formatRupiah(pricing.subtotalFinal)}</Text>
            {pricing.hasDiscount && (
              <Text style={styles.subtotalSave}>
                Hemat {formatRupiah(pricing.subtotalSavings)}
              </Text>
            )}
          </View>
        </View>

        <View style={styles.cardDivider} />

        <View style={styles.cardBottom}>
          <Pressable
            onPress={() => {
              triggerLightHaptic();
              setEditingItem(item);
            }}
            style={({ pressed }) => [
              styles.discountBtn,
              pricing.hasDiscount && styles.discountBtnActive,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons
              name="pricetag-outline"
              size={15}
              color={pricing.hasDiscount ? colors.white : colors.accentDark}
            />
            <Text
              style={[
                styles.discountBtnText,
                pricing.hasDiscount && styles.discountBtnTextActive,
              ]}
              numberOfLines={1}
            >
              {discountButtonText}
            </Text>
          </Pressable>

          <View style={styles.qtyActions}>
            <View style={styles.stepper}>
              <Pressable
                onPress={() => {
                  triggerSelectionHaptic();
                  updateCartItemQuantity(item.id, item.quantity - 1);
                }}
                style={styles.stepperBtn}
                hitSlop={4}
                accessibilityLabel="Kurangi jumlah"
              >
                <Ionicons name="remove" size={16} color={colors.text} />
              </Pressable>
              <Text style={styles.stepperValue}>{item.quantity}</Text>
              <Pressable
                onPress={() => {
                  triggerSelectionHaptic();
                  updateCartItemQuantity(item.id, item.quantity + 1);
                }}
                style={styles.stepperBtn}
                hitSlop={4}
                accessibilityLabel="Tambah jumlah"
              >
                <Ionicons name="add" size={16} color={colors.text} />
              </Pressable>
            </View>

            <Pressable
              onPress={() => {
                triggerLightHaptic();
                removeCartItem(item.id);
              }}
              style={styles.trashBtn}
              hitSlop={6}
              accessibilityLabel="Hapus barang"
            >
              <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
            </Pressable>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + 10 }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>Keranjang Belanja</Text>
          <Pressable
            onPress={() => {
              triggerLightHaptic();
              setStoreModalOpen(true);
            }}
            style={({ pressed }) => [styles.storeChip, pressed && styles.pressed]}
          >
            <View style={[styles.storeDot, { backgroundColor: activeStore.color }]} />
            <Text style={styles.storeChipText}>{activeStore.name}</Text>
            <Ionicons name="chevron-down" size={12} color={colors.textSecondary} />
          </Pressable>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => {
              triggerLightHaptic();
              setManualError('');
              setManualModalOpen(true);
            }}
            style={({ pressed }) => [styles.headerPillBtn, pressed && styles.pressed]}
          >
            <Ionicons name="add" size={16} color={colors.primaryDark} />
            <Text style={styles.headerPillText}>Manual</Text>
          </Pressable>
          {cart.length > 0 && (
            <Pressable
              onPress={handleConfirmClear}
              style={({ pressed }) => [styles.clearBtn, pressed && styles.pressed]}
            >
              <Text style={styles.clearBtnText}>Kosongkan</Text>
            </Pressable>
          )}
        </View>
      </View>

      {/* Summary Card */}
      <View style={[styles.summaryCard, shadow.card]}>
        <View style={styles.summaryTopRow}>
          <View>
            <Text style={styles.summaryLabel}>Estimasi Total Belanja</Text>
            <Text style={styles.summaryTotal}>{formatRupiah(cartSummary.totalFinal)}</Text>
          </View>
          <View style={styles.summaryCountBox}>
            <Text style={styles.summaryCountNum}>{cartSummary.totalQuantity}</Text>
            <Text style={styles.summaryCountText}>barang</Text>
          </View>
        </View>

        <View style={styles.summaryBottomRow}>
          <Text style={styles.summaryMeta}>
            {cartSummary.uniqueItems} jenis barang
            {cartSummary.totalSavings > 0 ? `  •  ` : ''}
            {cartSummary.totalSavings > 0 && (
              <Text style={styles.summaryStrike}>{formatRupiah(cartSummary.totalOriginal)}</Text>
            )}
          </Text>

          {cartSummary.totalSavings > 0 && (
            <View style={styles.savingsBadge}>
              <Ionicons name="sparkles" size={12} color={colors.accentDark} />
              <Text style={styles.savingsBadgeText}>
                Hemat {formatRupiah(cartSummary.totalSavings)}
              </Text>
            </View>
          )}
        </View>
      </View>

      {/* List or Empty */}
      {cart.length === 0 ? (
        <View style={styles.emptyWrap}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="cart-outline" size={40} color={colors.primary} />
          </View>
          <Text style={styles.emptyTitle}>Keranjang masih kosong</Text>
          <Text style={styles.emptyDesc}>
            Scan barcode barang di rak untuk mulai menghitung total belanjaanmu sebelum ke kasir.
          </Text>
          <Pressable
            onPress={() => {
              triggerLightHaptic();
              onGoToScan();
            }}
            style={({ pressed }) => [styles.emptyCta, pressed && styles.pressed]}
          >
            <Ionicons name="scan" size={18} color={colors.white} />
            <Text style={styles.emptyCtaText}>Mulai Scan</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={cart}
          keyExtractor={(item) => item.id}
          renderItem={renderCartItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Discount & Custom Price Modal */}
      <DiscountModal
        visible={editingItem !== null}
        item={editingItem}
        activeStoreName={activeStore.name}
        onClose={() => setEditingItem(null)}
        onSave={(itemId, payload) => {
          updateCartItemPricing(itemId, payload);
        }}
      />

      <StoreSelectorModal
        visible={storeModalOpen}
        onClose={() => setStoreModalOpen(false)}
      />

      {/* Quick Manual Item Modal */}
      <Modal
        visible={manualModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setManualModalOpen(false)}
        statusBarTranslucent
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable style={styles.modalDismiss} onPress={() => setManualModalOpen(false)} />
          <View style={[styles.modalSheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
            <View style={styles.handle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Tambah Barang Manual</Text>
              <Pressable onPress={() => setManualModalOpen(false)} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </Pressable>
            </View>
            <Text style={styles.modalSub}>
              Cocok untuk barang tanpa barcode seperti sayur, buah, atau roti.
            </Text>

            <View style={styles.modalField}>
              <Text style={styles.modalLabel}>Nama Barang</Text>
              <TextInput
                value={manualName}
                onChangeText={(val) => {
                  setManualName(val);
                  if (manualError) setManualError('');
                }}
                placeholder="Contoh: Apel Fuji 1kg"
                placeholderTextColor={colors.textMuted}
                style={styles.modalInput}
              />
            </View>

            <View style={styles.modalField}>
              <Text style={styles.modalLabel}>Harga Satuan (Rp)</Text>
              <View style={styles.currencyWrap}>
                <Text style={styles.currencyPrefix}>Rp</Text>
                <TextInput
                  value={manualPriceText}
                  onChangeText={(raw) => {
                    const val = parseRupiahInput(raw);
                    setManualPriceText(val > 0 ? formatDigits(val) : '');
                    if (manualError) setManualError('');
                  }}
                  placeholder="0"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="number-pad"
                  style={styles.currencyInput}
                />
              </View>
            </View>

            <View style={styles.modalQtyRow}>
              <Text style={styles.modalLabel}>Jumlah</Text>
              <View style={styles.stepper}>
                <Pressable
                  onPress={() => setManualQty((q) => Math.max(1, q - 1))}
                  style={styles.stepperBtn}
                >
                  <Ionicons name="remove" size={16} color={colors.text} />
                </Pressable>
                <Text style={styles.stepperValue}>{manualQty}</Text>
                <Pressable
                  onPress={() => setManualQty((q) => q + 1)}
                  style={styles.stepperBtn}
                >
                  <Ionicons name="add" size={16} color={colors.text} />
                </Pressable>
              </View>
            </View>

            {manualError ? <Text style={styles.modalError}>{manualError}</Text> : null}

            <Pressable
              onPress={handleAddManualItem}
              style={({ pressed }) => [styles.modalPrimaryBtn, pressed && styles.pressed]}
            >
              <Text style={styles.modalPrimaryBtnText}>Masukkan ke Keranjang</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    marginBottom: 12,
    gap: 8,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
  },
  headerLeft: {
    flex: 1,
    gap: 5,
    alignItems: 'flex-start',
  },
  storeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  storeDot: {
    width: 8,
    height: 8,
    borderRadius: radius.pill,
  },
  storeChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  headerPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  clearBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
  },
  clearBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  summaryCard: {
    marginHorizontal: 18,
    marginBottom: 14,
    backgroundColor: colors.primary,
    borderRadius: radius.xl,
    padding: 18,
    gap: 10,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  summaryLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.85)',
  },
  summaryTotal: {
    fontSize: 30,
    fontWeight: '800',
    color: colors.white,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  summaryCountBox: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: 'center',
    minWidth: 64,
  },
  summaryCountNum: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.white,
    fontVariant: ['tabular-nums'],
  },
  summaryCountText: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.9)',
  },
  summaryBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  summaryMeta: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.88)',
    fontVariant: ['tabular-nums'],
  },
  summaryStrike: {
    textDecorationLine: 'line-through',
    color: 'rgba(255,255,255,0.72)',
  },
  savingsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  savingsBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.accentDark,
    fontVariant: ['tabular-nums'],
  },
  listContent: {
    paddingHorizontal: 18,
    paddingBottom: 24,
    gap: 12,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 11,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
  },
  itemImage: {
    width: 48,
    height: 48,
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
  },
  itemIconBox: {
    width: 46,
    height: 46,
    borderRadius: radius.sm,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemInfo: {
    flex: 1,
    gap: 3,
  },
  itemName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    lineHeight: 20,
  },
  itemMeta: {
    fontSize: 12,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  priceLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  unitOld: {
    fontSize: 12,
    color: colors.textMuted,
    textDecorationLine: 'line-through',
    fontVariant: ['tabular-nums'],
  },
  unitFinal: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  badgeDiscount: {
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    borderRadius: radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  badgeDiscountText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.accentDark,
    fontVariant: ['tabular-nums'],
  },
  badgeRaised: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  badgeRaisedText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  subtotalCol: {
    alignItems: 'flex-end',
    gap: 2,
  },
  subtotalLabel: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '500',
  },
  subtotalValue: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.primaryDark,
    fontVariant: ['tabular-nums'],
  },
  subtotalSave: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.accentDark,
    fontVariant: ['tabular-nums'],
  },
  cardDivider: {
    height: 1,
    backgroundColor: colors.surfaceMuted,
  },
  cardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  discountBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    borderRadius: radius.pill,
    paddingHorizontal: 11,
    paddingVertical: 7,
    flexShrink: 1,
  },
  discountBtnActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  discountBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.accentDark,
  },
  discountBtnTextActive: {
    color: colors.white,
  },
  qtyActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    padding: 3,
    gap: 4,
  },
  stepperBtn: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  stepperValue: {
    minWidth: 24,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  trashBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 36,
    gap: 10,
  },
  emptyIconCircle: {
    width: 82,
    height: 82,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  emptyTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 6,
  },
  emptyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingHorizontal: 22,
    height: 48,
    borderRadius: radius.pill,
  },
  emptyCtaText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.white,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  modalDismiss: {
    flex: 1,
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 12,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.borderStrong,
    marginBottom: 4,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.text,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSub: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: -6,
  },
  modalField: {
    gap: 6,
  },
  modalLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  modalInput: {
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
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    height: 50,
  },
  currencyPrefix: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textSecondary,
    marginRight: 8,
  },
  currencyInput: {
    flex: 1,
    fontSize: 19,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  modalQtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalError: {
    fontSize: 13,
    color: colors.danger,
  },
  modalPrimaryBtn: {
    backgroundColor: colors.primary,
    height: 50,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  modalPrimaryBtnText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.85,
  },
});
