import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { CartScreen } from './src/components/CartScreen';
import { CatalogScreen } from './src/components/CatalogScreen';
import { ScannerScreen } from './src/components/ScannerScreen';
import { StoreProvider, useStore } from './src/context/StoreContext';
import { colors, radius } from './src/theme/tokens';
import type { TabKey } from './src/types/models';
import { triggerSelectionHaptic } from './src/utils/haptics';

function MainShell() {
  const insets = useSafeAreaInsets();
  const { cartSummary } = useStore();
  const [activeTab, setActiveTab] = useState<TabKey>('scan');

  const tabs: Array<{
    key: TabKey;
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    iconActive: keyof typeof Ionicons.glyphMap;
    badge?: number;
  }> = [
    {
      key: 'scan',
      label: 'Scan',
      icon: 'scan-outline',
      iconActive: 'scan',
    },
    {
      key: 'cart',
      label: 'Keranjang',
      icon: 'cart-outline',
      iconActive: 'cart',
      badge: cartSummary.totalQuantity,
    },
    {
      key: 'catalog',
      label: 'Katalog',
      icon: 'pricetags-outline',
      iconActive: 'pricetags',
    },
  ];

  const handleSelectTab = (key: TabKey) => {
    if (key === activeTab) return;
    triggerSelectionHaptic();
    setActiveTab(key);
  };

  return (
    <View style={styles.root}>
      <StatusBar style={activeTab === 'scan' ? 'light' : 'dark'} />

      <View style={styles.content}>
        {activeTab === 'scan' && (
          <ScannerScreen
            isActive={activeTab === 'scan'}
            onOpenCart={() => setActiveTab('cart')}
          />
        )}
        {activeTab === 'cart' && (
          <CartScreen onGoToScan={() => setActiveTab('scan')} />
        )}
        {activeTab === 'catalog' && <CatalogScreen />}
      </View>

      <View
        style={[
          styles.tabBar,
          { paddingBottom: Math.max(insets.bottom, 10) },
        ]}
      >
        {tabs.map((tab) => {
          const focused = tab.key === activeTab;
          return (
            <Pressable
              key={tab.key}
              onPress={() => handleSelectTab(tab.key)}
              style={({ pressed }) => [styles.tabItem, pressed && styles.tabPressed]}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
            >
              <View style={[styles.iconWrap, focused && styles.iconWrapActive]}>
                <Ionicons
                  name={focused ? tab.iconActive : tab.icon}
                  size={22}
                  color={focused ? colors.primaryDark : colors.textMuted}
                />
                {tab.badge !== undefined && tab.badge > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>
                      {tab.badge > 99 ? '99+' : tab.badge}
                    </Text>
                  </View>
                )}
              </View>
              <Text style={[styles.tabLabel, focused && styles.tabLabelActive]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <MainShell />
      </StoreProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
    paddingHorizontal: 10,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabPressed: {
    opacity: 0.72,
  },
  iconWrap: {
    paddingHorizontal: 18,
    paddingVertical: 5,
    borderRadius: radius.pill,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: {
    backgroundColor: colors.primarySoft,
  },
  badge: {
    position: 'absolute',
    top: -1,
    right: 6,
    minWidth: 18,
    height: 18,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  badgeText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textMuted,
  },
  tabLabelActive: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
});
