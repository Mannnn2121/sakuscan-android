import React, { useMemo, useState } from 'react';
import {
  FlatList,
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
import { colors, radius } from '../theme/tokens';
import type { CatalogProduct } from '../types/models';
import { triggerLightHaptic } from '../utils/haptics';
import { formatRupiah } from '../utils/pricing';

interface ManualBarcodeModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmitBarcode: (barcode: string) => void;
}

export function ManualBarcodeModal({
  visible,
  onClose,
  onSubmitBarcode,
}: ManualBarcodeModalProps) {
  const insets = useSafeAreaInsets();
  const { catalogList } = useStore();
  const [codeInput, setCodeInput] = useState('');

  const sampleProducts = useMemo(() => catalogList.slice(0, 12), [catalogList]);

  const handleSubmit = () => {
    const clean = codeInput.trim();
    if (!clean) return;
    triggerLightHaptic();
    setCodeInput('');
    onClose();
    onSubmitBarcode(clean);
  };

  const handlePickSample = (product: CatalogProduct) => {
    triggerLightHaptic();
    setCodeInput('');
    onClose();
    onSubmitBarcode(product.barcode);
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
            <View>
              <Text style={styles.title}>Ketik Kode Barcode</Text>
              <Text style={styles.subtitle}>Masukkan angka di bawah garis barcode</Text>
            </View>
            <Pressable
              onPress={onClose}
              style={styles.closeBtn}
              hitSlop={10}
              accessibilityLabel="Tutup"
            >
              <Ionicons name="close" size={20} color={colors.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.inputRow}>
            <View style={styles.inputWrap}>
              <Ionicons name="barcode-outline" size={20} color={colors.textMuted} />
              <TextInput
                value={codeInput}
                onChangeText={setCodeInput}
                placeholder="Contoh: 8998866200578"
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
                returnKeyType="search"
                onSubmitEditing={handleSubmit}
                style={styles.input}
                maxLength={24}
              />
              {codeInput.length > 0 && (
                <Pressable onPress={() => setCodeInput('')} hitSlop={8}>
                  <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                </Pressable>
              )}
            </View>
            <Pressable
              onPress={handleSubmit}
              disabled={!codeInput.trim()}
              style={({ pressed }) => [
                styles.findBtn,
                !codeInput.trim() && styles.findBtnDisabled,
                pressed && styles.btnPressed,
              ]}
            >
              <Text style={styles.findBtnText}>Cari</Text>
            </Pressable>
          </View>

          <Text style={styles.sectionLabel}>Atau pilih barang contoh untuk simulasi scan:</Text>

          <FlatList
            data={sampleProducts}
            keyExtractor={(item) => item.barcode}
            style={styles.list}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => handlePickSample(item)}
                style={({ pressed }) => [styles.sampleRow, pressed && styles.sampleRowPressed]}
              >
                <View style={styles.sampleIcon}>
                  <Ionicons name="cube-outline" size={18} color={colors.primary} />
                </View>
                <View style={styles.sampleBody}>
                  <Text style={styles.sampleName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.sampleMeta} numberOfLines={1}>
                    {item.barcode}
                    {item.category ? ` • ${item.category}` : ''}
                  </Text>
                </View>
                <Text style={styles.samplePrice}>{formatRupiah(item.price)}</Text>
              </Pressable>
            )}
          />
        </View>
      </KeyboardAvoidingView>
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
    maxHeight: '82%',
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
    marginBottom: 16,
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
  inputRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 18,
  },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    height: 48,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  findBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: 20,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  findBtnDisabled: {
    backgroundColor: colors.borderStrong,
  },
  findBtnText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
  },
  btnPressed: {
    opacity: 0.85,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 10,
  },
  list: {
    maxHeight: 330,
  },
  listContent: {
    gap: 8,
    paddingBottom: 6,
  },
  sampleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sampleRowPressed: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryBorder,
  },
  sampleIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sampleBody: {
    flex: 1,
  },
  sampleName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  sampleMeta: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  samplePrice: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primaryDark,
    fontVariant: ['tabular-nums'],
  },
});
