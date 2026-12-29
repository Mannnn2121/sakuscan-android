import React, { useMemo, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../context/StoreContext';
import { colors, radius, shadow } from '../theme/tokens';
import type { CatalogProduct } from '../types/models';
import {
  groupCatalogByCategory,
  normalizeCategory,
  PRODUCT_CATEGORIES,
  type CatalogCategorySection,
  type ProductCategory,
} from '../utils/categories';
import { triggerLightHaptic, triggerSelectionHaptic, triggerSuccessHaptic } from '../utils/haptics';
import { formatDigits, formatRupiah, parseRupiahInput } from '../utils/pricing';
import { resolveProductPriceForStore } from '../utils/storePrices';
import { openPriceReferenceSearch } from '../utils/webSearch';
import { PriceTagScannerModal } from './PriceTagScannerModal';
import { StoreSelectorModal } from './StoreSelectorModal';

type CategoryFilter = 'all' | ProductCategory;

export function CatalogScreen() {
  const insets = useSafeAreaInsets();
  const {
    stores,
    activeStore,
    activeStoreId,
    catalogList,
    upsertCatalogProduct,
    deleteCatalogProduct,
    addToCart,
  } = useStore();

  const [query, setQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<CategoryFilter>('all');
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [storeModalOpen, setStoreModalOpen] = useState(false);
  const [ocrOpen, setOcrOpen] = useState(false);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingBarcodeLocked, setEditingBarcodeLocked] = useState(false);
  const [formBarcode, setFormBarcode] = useState('');
  const [formName, setFormName] = useState('');
  const [formBrand, setFormBrand] = useState('');
  const [formCategory, setFormCategory] = useState<ProductCategory>('Lainnya');
  const [formPriceText, setFormPriceText] = useState('');
  const [formError, setFormError] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 1900);
  };

  const searchFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return catalogList;
    return catalogList.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        (p.brand?.toLowerCase().includes(q) ?? false) ||
        (p.category?.toLowerCase().includes(q) ?? false)
    );
  }, [catalogList, query]);

  const categoryCounts = useMemo(() => {
    const map = new Map<ProductCategory, number>();
    for (const p of searchFiltered) {
      const cat = normalizeCategory(p.category);
      map.set(cat, (map.get(cat) ?? 0) + 1);
    }
    return map;
  }, [searchFiltered]);

  const availableFilterCategories = useMemo(() => {
    return PRODUCT_CATEGORIES.filter((c) => (categoryCounts.get(c.id) ?? 0) > 0);
  }, [categoryCounts]);

  const visibleProducts = useMemo(() => {
    if (selectedFilter === 'all') return searchFiltered;
    return searchFiltered.filter((p) => normalizeCategory(p.category) === selectedFilter);
  }, [searchFiltered, selectedFilter]);

  const sections = useMemo(() => {
    return groupCatalogByCategory(
      visibleProducts,
      (p) => resolveProductPriceForStore(p, activeStoreId).price
    );
  }, [visibleProducts, activeStoreId]);

  const openCreateModal = () => {
    triggerLightHaptic();
    setEditingBarcodeLocked(false);
    setFormBarcode('');
    setFormName('');
    setFormBrand('');
    setFormCategory(selectedFilter === 'all' ? 'Minuman' : selectedFilter);
    setFormPriceText('');
    setFormError('');
    setEditorOpen(true);
  };

  const openEditModal = (product: CatalogProduct) => {
    triggerLightHaptic();
    const resolved = resolveProductPriceForStore(product, activeStoreId);
    setEditingBarcodeLocked(true);
    setFormBarcode(product.barcode);
    setFormName(product.name);
    setFormBrand(product.brand ?? '');
    setFormCategory(normalizeCategory(product.category));
    setFormPriceText(resolved.price > 0 ? formatDigits(resolved.price) : '');
    setFormError('');
    setEditorOpen(true);
  };

  const handleSaveProduct = () => {
    const barcode = formBarcode.trim();
    const name = formName.trim();
    const price = parseRupiahInput(formPriceText);
    if (!barcode) {
      setFormError('Kode barcode wajib diisi.');
      return;
    }
    if (!name) {
      setFormError('Nama barang wajib diisi.');
      return;
    }
    if (price <= 0) {
      setFormError('Harga barang harus lebih dari 0.');
      return;
    }
    triggerSuccessHaptic();
    upsertCatalogProduct({
      barcode,
      name,
      brand: formBrand.trim() || undefined,
      category: formCategory,
      price,
      isSeed: false,
    });
    setEditorOpen(false);
    showToast(editingBarcodeLocked ? 'Barang diperbarui' : 'Barang ditambahkan ke katalog');
  };

  const handleDelete = (product: CatalogProduct) => {
    Alert.alert('Hapus Barang?', `"${product.name}" akan dihapus dari katalog tersimpan.`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => {
          triggerLightHaptic();
          deleteCatalogProduct(product.barcode);
          showToast('Barang dihapus dari katalog');
        },
      },
    ]);
  };

  const handleQuickAdd = (product: CatalogProduct) => {
    triggerSuccessHaptic();
    const resolved = resolveProductPriceForStore(product, activeStoreId);
    addToCart({
      barcode: product.barcode,
      name: product.name,
      brand: product.brand,
      category: product.category,
      imageUrl: product.imageUrl,
      originalPrice: resolved.price,
      quantity: 1,
    });
    showToast(`+1 ${product.name}`);
  };

  const renderSectionHeader = ({ section }: { section: CatalogCategorySection }) => {
    const rangeText =
      section.minPrice === section.maxPrice
        ? formatRupiah(section.minPrice)
        : `${formatRupiah(section.minPrice)} – ${formatRupiah(section.maxPrice)}`;

    return (
      <View style={styles.sectionHeader}>
        <View style={styles.sectionLeft}>
          <View style={styles.sectionIconWrap}>
            <Ionicons
              name={section.icon as keyof typeof Ionicons.glyphMap}
              size={16}
              color={colors.primaryDark}
            />
          </View>
          <View>
            <Text style={styles.sectionTitle}>{section.label}</Text>
            <Text style={styles.sectionMeta}>
              {section.count} barang • {rangeText}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  const renderItem = ({ item }: { item: CatalogProduct }) => {
    const resolved = resolveProductPriceForStore(item, activeStoreId);
    const storeEntries = Object.entries(item.storePrices ?? {});
    const hasMultiStore =
      storeEntries.length > 1 || (storeEntries.length === 1 && !resolved.matchedStore);

    return (
      <View style={[styles.card, shadow.card]}>
        <View style={styles.cardTop}>
          <View style={styles.cardBody}>
            <Text style={styles.cardName} numberOfLines={2}>
              {item.name}
            </Text>
            <View style={styles.metaRow}>
              <Text style={styles.cardMeta} numberOfLines={1}>
                {item.barcode}
                {item.brand ? ` • ${item.brand}` : ''}
              </Text>
              {item.isSeed && (
                <View style={styles.seedBadge}>
                  <Text style={styles.seedBadgeText}>Acuan</Text>
                </View>
              )}
            </View>
            {hasMultiStore && (
              <View style={styles.storePricesRow}>
                {storeEntries.map(([sId, rec]) => {
                  const st = stores.find((s) => s.id === sId);
                  if (!st) return null;
                  return (
                    <View key={sId} style={styles.storePricePill}>
                      <View style={[styles.storeMiniDot, { backgroundColor: st.color }]} />
                      <Text style={styles.storePricePillText}>
                        {st.name} {formatRupiah(rec.price)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
          <View style={styles.priceCol}>
            <Text style={styles.cardPrice}>{formatRupiah(resolved.price)}</Text>
            {!resolved.matchedStore && activeStoreId !== 'umum' && (
              <Text style={styles.fallbackTag}>Umum</Text>
            )}
          </View>
        </View>

        <View style={styles.cardActions}>
          <Pressable
            onPress={() => handleQuickAdd(item)}
            style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}
          >
            <Ionicons name="add-circle-outline" size={16} color={colors.primaryDark} />
            <Text style={styles.addBtnText}>Keranjang</Text>
          </Pressable>

          <View style={styles.secondaryActions}>
            <Pressable
              onPress={() => openEditModal(item)}
              style={({ pressed }) => [styles.iconActionBtn, pressed && styles.pressed]}
              accessibilityLabel="Edit barang"
            >
              <Ionicons name="create-outline" size={16} color={colors.textSecondary} />
              <Text style={styles.editText}>Edit</Text>
            </Pressable>
            <Pressable
              onPress={() => handleDelete(item)}
              style={({ pressed }) => [styles.deleteBtn, pressed && styles.pressed]}
              accessibilityLabel="Hapus barang"
            >
              <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
            </Pressable>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + 10 }]}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>Katalog Harga</Text>
          <View style={styles.headerSubRow}>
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
            <Text style={styles.headerSub}>
              {catalogList.length} produk • {availableFilterCategories.length} jenis
            </Text>
          </View>
        </View>
        <Pressable
          onPress={openCreateModal}
          style={({ pressed }) => [styles.newBtn, pressed && styles.pressed]}
        >
          <Ionicons name="add" size={18} color={colors.white} />
          <Text style={styles.newBtnText}>Tambah</Text>
        </Pressable>
      </View>

      {/* Search */}
      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Cari nama barang, jenis, merek, atau barcode..."
          placeholderTextColor={colors.textMuted}
          style={styles.searchInput}
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery('')} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </Pressable>
        )}
      </View>

      {/* Category Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterBar}
        contentContainerStyle={styles.filterBarContent}
      >
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            setSelectedFilter('all');
          }}
          style={[styles.filterChip, selectedFilter === 'all' && styles.filterChipActive]}
        >
          <Text
            style={[
              styles.filterChipText,
              selectedFilter === 'all' && styles.filterChipTextActive,
            ]}
          >
            Semua ({searchFiltered.length})
          </Text>
        </Pressable>

        {availableFilterCategories.map((cat) => {
          const active = selectedFilter === cat.id;
          const count = categoryCounts.get(cat.id) ?? 0;
          return (
            <Pressable
              key={cat.id}
              onPress={() => {
                triggerSelectionHaptic();
                setSelectedFilter(cat.id);
              }}
              style={[styles.filterChip, active && styles.filterChipActive]}
            >
              <Ionicons
                name={cat.icon as keyof typeof Ionicons.glyphMap}
                size={13}
                color={active ? colors.white : colors.textSecondary}
              />
              <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                {cat.label} ({count})
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {toast ? (
        <View style={styles.toast}>
          <Ionicons name="checkmark-circle" size={16} color={colors.primary} />
          <Text style={styles.toastText} numberOfLines={1}>
            {toast}
          </Text>
        </View>
      ) : null}

      <SectionList
        sections={sections}
        keyExtractor={(item) => item.barcode}
        renderItem={renderItem}
        renderSectionHeader={renderSectionHeader}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="search-outline" size={32} color={colors.textMuted} />
            <Text style={styles.emptyText}>Barang tidak ditemukan di katalog.</Text>
          </View>
        }
      />

      {/* Create / Edit Modal */}
      <Modal
        visible={editorOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setEditorOpen(false)}
        statusBarTranslucent
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable style={styles.modalDismiss} onPress={() => setEditorOpen(false)} />
          <View style={[styles.modalSheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
            <View style={styles.handle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingBarcodeLocked ? 'Edit Barang' : 'Tambah ke Katalog'}
              </Text>
              <Pressable onPress={() => setEditorOpen(false)} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.modalScroll}
            >
              <View style={styles.field}>
                <Text style={styles.label}>Kode Barcode</Text>
                <TextInput
                  value={formBarcode}
                  onChangeText={setFormBarcode}
                  editable={!editingBarcodeLocked}
                  placeholder="Contoh: 8998866200578"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="number-pad"
                  style={[styles.input, editingBarcodeLocked && styles.inputDisabled]}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Nama Barang</Text>
                <TextInput
                  value={formName}
                  onChangeText={(val) => {
                    setFormName(val);
                    if (formError) setFormError('');
                  }}
                  placeholder="Contoh: Teh Botol Sosro 450ml"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Jenis Barang (Kategori)</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.catPickScroll}
                >
                  {PRODUCT_CATEGORIES.map((cat) => {
                    const selected = formCategory === cat.id;
                    return (
                      <Pressable
                        key={cat.id}
                        onPress={() => {
                          triggerSelectionHaptic();
                          setFormCategory(cat.id);
                        }}
                        style={[styles.catPickChip, selected && styles.catPickChipActive]}
                      >
                        <Ionicons
                          name={cat.icon as keyof typeof Ionicons.glyphMap}
                          size={13}
                          color={selected ? colors.white : colors.textSecondary}
                        />
                        <Text
                          style={[
                            styles.catPickChipText,
                            selected && styles.catPickChipTextActive,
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
                <Text style={styles.label}>Merek (opsional)</Text>
                <TextInput
                  value={formBrand}
                  onChangeText={setFormBrand}
                  placeholder="Contoh: Sosro"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                />
              </View>

              <View style={styles.field}>
                <View style={styles.labelRow}>
                  <Text style={styles.label}>Harga di {activeStore.name} (Rp)</Text>
                  <View style={styles.labelBtns}>
                    <Pressable
                      onPress={() => {
                        triggerLightHaptic();
                        setOcrOpen(true);
                      }}
                      style={({ pressed }) => [styles.ocrBtn, pressed && styles.pressed]}
                    >
                      <Ionicons name="camera-outline" size={13} color={colors.primaryDark} />
                      <Text style={styles.ocrBtnText}>Scan Harga</Text>
                    </Pressable>
                    {(formName.trim() || formBarcode.trim()) && (
                      <Pressable
                        onPress={() => {
                          triggerLightHaptic();
                          void openPriceReferenceSearch('google', formName, formBarcode);
                        }}
                        style={({ pressed }) => [styles.webRefBtn, pressed && styles.pressed]}
                      >
                        <Ionicons name="search-outline" size={13} color={colors.info} />
                        <Text style={styles.webRefText}>Google</Text>
                      </Pressable>
                    )}
                  </View>
                </View>
                <View style={styles.currencyWrap}>
                  <Text style={styles.currencyPrefix}>Rp</Text>
                  <TextInput
                    value={formPriceText}
                    onChangeText={(raw) => {
                      const val = parseRupiahInput(raw);
                      setFormPriceText(val > 0 ? formatDigits(val) : '');
                      if (formError) setFormError('');
                    }}
                    placeholder="0"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="number-pad"
                    style={styles.currencyInput}
                  />
                </View>
              </View>

              {formError ? <Text style={styles.formError}>{formError}</Text> : null}

              <Pressable
                onPress={handleSaveProduct}
                style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
              >
                <Text style={styles.primaryBtnText}>
                  {editingBarcodeLocked ? 'Simpan Perubahan' : 'Simpan Barang'}
                </Text>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <StoreSelectorModal
        visible={storeModalOpen}
        onClose={() => setStoreModalOpen(false)}
      />

      <PriceTagScannerModal
        visible={ocrOpen}
        title={`Scan Harga di ${activeStore.name}`}
        onClose={() => setOcrOpen(false)}
        onSelectPrice={(price) => {
          setFormPriceText(formatDigits(price));
          if (formError) setFormError('');
          setOcrOpen(false);
        }}
      />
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
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
  },
  headerLeft: {
    flex: 1,
    gap: 5,
  },
  headerSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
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
  headerSub: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    height: 40,
    borderRadius: radius.pill,
  },
  newBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.white,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 18,
    marginBottom: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
  },
  filterBar: {
    flexGrow: 0,
    marginBottom: 10,
  },
  filterBarContent: {
    paddingHorizontal: 18,
    gap: 7,
    paddingVertical: 2,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  filterChipTextActive: {
    color: colors.white,
    fontWeight: '700',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'center',
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
    marginBottom: 8,
    maxWidth: '90%',
  },
  toastText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primaryDark,
  },
  listContent: {
    paddingHorizontal: 18,
    paddingBottom: 26,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  sectionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sectionIconWrap: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  sectionMeta: {
    fontSize: 12,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    gap: 9,
    marginBottom: 9,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
  },
  cardBody: {
    flex: 1,
    gap: 3,
  },
  cardName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    lineHeight: 20,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  cardMeta: {
    fontSize: 12,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  seedBadge: {
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: radius.pill,
  },
  seedBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  cardPrice: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.primaryDark,
    fontVariant: ['tabular-nums'],
  },
  priceCol: {
    alignItems: 'flex-end',
    gap: 2,
  },
  fallbackTag: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.accentDark,
  },
  storePricesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 3,
  },
  storePricePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  storeMiniDot: {
    width: 6,
    height: 6,
    borderRadius: radius.pill,
  },
  storePricePillText: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.surfaceMuted,
    paddingTop: 8,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  addBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  secondaryActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  editText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  deleteBtn: {
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    gap: 8,
  },
  emptyText: {
    fontSize: 14,
    color: colors.textSecondary,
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
    maxHeight: '88%',
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.borderStrong,
    marginBottom: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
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
  modalScroll: {
    gap: 12,
    paddingBottom: 6,
  },
  field: {
    gap: 6,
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
  labelBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ocrBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  ocrBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  webRefBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.infoSoft,
    borderWidth: 1,
    borderColor: colors.infoBorder,
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  webRefText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.info,
  },
  catPickScroll: {
    gap: 6,
    paddingVertical: 2,
  },
  catPickChip: {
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
  catPickChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  catPickChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  catPickChipTextActive: {
    color: colors.white,
    fontWeight: '700',
  },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 15,
    color: colors.text,
  },
  inputDisabled: {
    color: colors.textMuted,
    backgroundColor: colors.surfaceMuted,
  },
  currencyWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    height: 48,
  },
  currencyPrefix: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textSecondary,
    marginRight: 8,
  },
  currencyInput: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  formError: {
    fontSize: 13,
    color: colors.danger,
  },
  primaryBtn: {
    backgroundColor: colors.primary,
    height: 50,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryBtnText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.85,
  },
});
