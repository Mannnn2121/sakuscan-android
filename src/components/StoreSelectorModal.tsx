import React, { useState } from 'react';
import {
  Alert,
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
import type { StoreProfile } from '../types/models';
import { triggerLightHaptic, triggerSelectionHaptic, triggerSuccessHaptic } from '../utils/haptics';

interface StoreSelectorModalProps {
  visible: boolean;
  onClose: () => void;
}

export function StoreSelectorModal({ visible, onClose }: StoreSelectorModalProps) {
  const insets = useSafeAreaInsets();
  const { stores, activeStoreId, setActiveStoreId, addStoreProfile, deleteStoreProfile } =
    useStore();
  const [newStoreName, setNewStoreName] = useState('');

  const handleSelect = (store: StoreProfile) => {
    triggerSelectionHaptic();
    setActiveStoreId(store.id);
    onClose();
  };

  const handleAdd = () => {
    const clean = newStoreName.trim();
    if (!clean) return;
    triggerSuccessHaptic();
    addStoreProfile(clean);
    setNewStoreName('');
    onClose();
  };

  const handleDelete = (store: StoreProfile) => {
    Alert.alert(
      'Hapus Toko?',
      `Profil toko "${store.name}" akan dihapus dari daftar. Harga di toko lain tetap aman.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: () => {
            triggerLightHaptic();
            deleteStoreProfile(store.id);
          },
        },
      ]
    );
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
              <Text style={styles.title}>Pilih Toko Aktif</Text>
              <Text style={styles.subtitle}>
                Harga yang Anda simpan akan diingat terpisah untuk tiap toko
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={10}>
              <Ionicons name="close" size={20} color={colors.textSecondary} />
            </Pressable>
          </View>

          <FlatList
            data={stores}
            keyExtractor={(item) => item.id}
            style={styles.list}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => {
              const selected = item.id === activeStoreId;
              return (
                <Pressable
                  onPress={() => handleSelect(item)}
                  style={({ pressed }) => [
                    styles.storeRow,
                    selected && styles.storeRowSelected,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.storeLeft}>
                    <View style={[styles.colorDot, { backgroundColor: item.color }]} />
                    <View>
                      <Text style={[styles.storeName, selected && styles.storeNameSelected]}>
                        {item.name}
                      </Text>
                      <Text style={styles.storeHint}>
                        {item.id === 'umum'
                          ? 'Harga acuan default jika toko belum punya harga khusus'
                          : item.isBuiltIn
                          ? 'Toko bawaan'
                          : 'Toko kustom'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.storeRight}>
                    {!item.isBuiltIn && (
                      <Pressable
                        onPress={() => handleDelete(item)}
                        style={styles.deleteBtn}
                        hitSlop={8}
                      >
                        <Ionicons name="trash-outline" size={17} color={colors.textMuted} />
                      </Pressable>
                    )}
                    {selected && (
                      <Ionicons name="checkmark-circle" size={22} color={colors.primary} />
                    )}
                  </View>
                </Pressable>
              );
            }}
          />

          <View style={styles.addSection}>
            <Text style={styles.addLabel}>Tambah Toko Baru</Text>
            <View style={styles.addRow}>
              <TextInput
                value={newStoreName}
                onChangeText={setNewStoreName}
                placeholder="Contoh: Superindo, Alfamidi, Warung"
                placeholderTextColor={colors.textMuted}
                returnKeyType="done"
                onSubmitEditing={handleAdd}
                style={styles.addInput}
                maxLength={32}
              />
              <Pressable
                onPress={handleAdd}
                disabled={!newStoreName.trim()}
                style={({ pressed }) => [
                  styles.addBtn,
                  !newStoreName.trim() && styles.addBtnDisabled,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.addBtnText}>Tambah</Text>
              </Pressable>
            </View>
          </View>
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
  list: {
    maxHeight: 280,
  },
  listContent: {
    gap: 8,
    paddingBottom: 6,
  },
  storeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radius.md,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  storeRowSelected: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryBorder,
  },
  storeLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  colorDot: {
    width: 12,
    height: 12,
    borderRadius: radius.pill,
  },
  storeName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  storeNameSelected: {
    color: colors.primaryDark,
  },
  storeHint: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 1,
  },
  storeRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  deleteBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addSection: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceMuted,
    gap: 8,
  },
  addLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  addRow: {
    flexDirection: 'row',
    gap: 10,
  },
  addInput: {
    flex: 1,
    height: 46,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 13,
    fontSize: 14,
    color: colors.text,
  },
  addBtn: {
    height: 46,
    paddingHorizontal: 18,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnDisabled: {
    backgroundColor: colors.borderStrong,
  },
  addBtnText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.85,
  },
});
