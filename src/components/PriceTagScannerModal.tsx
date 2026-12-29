import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { extractTextFromImage, isSupported as isOcrSupported } from 'expo-text-extractor';
import { colors, radius, shadow } from '../theme/tokens';
import { triggerLightHaptic, triggerSuccessHaptic } from '../utils/haptics';
import { extractPricesFromOcrLines, type OcrPriceResult } from '../utils/priceOcr';
import { formatRupiah } from '../utils/pricing';

interface PriceTagScannerModalProps {
  visible: boolean;
  title?: string;
  onClose: () => void;
  onSelectPrice: (price: number) => void;
}

export function PriceTagScannerModal({
  visible,
  title = 'Scan Label Harga Rak',
  onClose,
  onSelectPrice,
}: PriceTagScannerModalProps) {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<React.ComponentRef<typeof CameraView>>(null);

  const [torchOn, setTorchOn] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [result, setResult] = useState<OcrPriceResult | null>(null);

  useEffect(() => {
    if (!visible) {
      setTorchOn(false);
      setProcessing(false);
      setErrorText(null);
      setResult(null);
    }
  }, [visible]);

  const handleCapture = async () => {
    if (processing || !cameraRef.current) return;
    triggerLightHaptic();
    setProcessing(true);
    setErrorText(null);
    setResult(null);

    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.75,
        skipProcessing: false,
      });

      if (!photo?.uri) {
        setErrorText('Gagal mengambil foto. Coba ulangi lagi.');
        return;
      }

      // expo-text-extractor expects a plain filesystem path on Android (not file://)
      const normalizedUri = photo.uri.startsWith('file://')
        ? photo.uri.replace(/^file:\/\//, '')
        : photo.uri;

      const lines = await extractTextFromImage(normalizedUri);
      const parsed = extractPricesFromOcrLines(Array.isArray(lines) ? lines : []);
      setResult(parsed);

      if (parsed.bestPrice !== null) {
        triggerSuccessHaptic();
      }
    } catch {
      setErrorText('Belum berhasil membaca teks dari foto. Pastikan cahaya cukup lalu foto ulang.');
    } finally {
      setProcessing(false);
    }
  };

  const handlePickPrice = (price: number) => {
    triggerSuccessHaptic();
    onSelectPrice(price);
    onClose();
  };

  const handleRetry = () => {
    triggerLightHaptic();
    setResult(null);
    setErrorText(null);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.root}>
        {!isOcrSupported ? (
          <View style={[styles.fallbackWrap, { paddingTop: insets.top + 24 }]}>
            <View style={styles.fallbackCard}>
              <Ionicons name="alert-circle-outline" size={40} color={colors.accent} />
              <Text style={styles.fallbackTitle}>OCR Tidak Didukung</Text>
              <Text style={styles.fallbackDesc}>
                Perangkat ini tidak mendukung pembacaan teks kamera. Silakan ketik harga secara manual.
              </Text>
              <Pressable onPress={onClose} style={styles.fallbackBtn}>
                <Text style={styles.fallbackBtnText}>Tutup</Text>
              </Pressable>
            </View>
          </View>
        ) : !permission?.granted ? (
          <View style={[styles.fallbackWrap, { paddingTop: insets.top + 24 }]}>
            <View style={styles.fallbackCard}>
              <Ionicons name="camera-outline" size={40} color={colors.primary} />
              <Text style={styles.fallbackTitle}>Izin Kamera Diperlukan</Text>
              <Text style={styles.fallbackDesc}>
                Izinkan kamera agar aplikasi bisa memotret dan membaca angka harga di rak toko secara offline.
              </Text>
              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  void requestPermission();
                }}
                style={styles.fallbackBtn}
              >
                <Text style={styles.fallbackBtnText}>Aktifkan Kamera</Text>
              </Pressable>
              <Pressable onPress={onClose} style={styles.fallbackSecondaryBtn}>
                <Text style={styles.fallbackSecondaryText}>Batal</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <>
            <CameraView
              ref={cameraRef}
              style={StyleSheet.absoluteFill}
              facing="back"
              enableTorch={torchOn}
            />

            <View pointerEvents="none" style={styles.scrimTop} />
            <View pointerEvents="none" style={styles.scrimBottom} />

            <View style={[styles.overlay, { paddingTop: insets.top + 10 }]}>
              {/* Top Bar */}
              <View style={styles.topBar}>
                <View style={styles.titlePill}>
                  <Ionicons name="pricetag" size={15} color="#4ADE80" />
                  <Text style={styles.titleText} numberOfLines={1}>
                    {title}
                  </Text>
                </View>

                <View style={styles.topActions}>
                  <Pressable
                    onPress={() => {
                      triggerLightHaptic();
                      setTorchOn((t) => !t);
                    }}
                    style={[styles.iconBtn, torchOn && styles.iconBtnActive]}
                    accessibilityLabel="Lampu flash"
                  >
                    <Ionicons
                      name={torchOn ? 'flash' : 'flash-outline'}
                      size={19}
                      color={torchOn ? colors.text : colors.white}
                    />
                  </Pressable>
                  <Pressable
                    onPress={onClose}
                    style={styles.iconBtn}
                    accessibilityLabel="Tutup"
                  >
                    <Ionicons name="close" size={20} color={colors.white} />
                  </Pressable>
                </View>
              </View>

              {/* Center Horizontal Price Tag Guide */}
              <View pointerEvents="none" style={styles.centerZone}>
                <View style={styles.tagFrame}>
                  <View style={[styles.corner, styles.cornerTL]} />
                  <View style={[styles.corner, styles.cornerTR]} />
                  <View style={[styles.corner, styles.cornerBL]} />
                  <View style={[styles.corner, styles.cornerBR]} />
                </View>
                <View style={styles.tipPill}>
                  <Text style={styles.tipText}>
                    Arahkan ke angka harga di rak (mis. Rp 14.900)
                  </Text>
                </View>
              </View>

              {/* Bottom Control / Result Panel */}
              <View
                style={[
                  styles.bottomPanel,
                  shadow.floating,
                  { paddingBottom: Math.max(insets.bottom, 16) },
                ]}
              >
                {processing ? (
                  <View style={styles.stateBox}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text style={styles.stateTitle}>Membaca angka harga...</Text>
                    <Text style={styles.stateSub}>Berjalan offline di HP Anda</Text>
                  </View>
                ) : errorText ? (
                  <View style={styles.stateBox}>
                    <Ionicons name="alert-circle-outline" size={30} color={colors.danger} />
                    <Text style={styles.errorText}>{errorText}</Text>
                    <Pressable
                      onPress={handleRetry}
                      style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
                    >
                      <Ionicons name="camera-outline" size={18} color={colors.white} />
                      <Text style={styles.primaryBtnText}>Foto Ulang</Text>
                    </Pressable>
                  </View>
                ) : result ? (
                  result.candidates.length > 0 ? (
                    <View style={styles.resultBox}>
                      <Text style={styles.resultHeading}>Harga Terbaca</Text>
                      <Text style={styles.resultBest}>
                        {formatRupiah(result.candidates[0].value)}
                      </Text>

                      {result.candidates.length > 1 && (
                        <View style={styles.chipsWrap}>
                          <Text style={styles.chipsLabel}>
                            Angka lain yang terdeteksi (ketuk untuk memilih):
                          </Text>
                          <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.chipsRow}
                          >
                            {result.candidates.map((cand) => (
                              <Pressable
                                key={cand.value}
                                onPress={() => handlePickPrice(cand.value)}
                                style={({ pressed }) => [
                                  styles.priceChip,
                                  cand.value === result.bestPrice && styles.priceChipPrimary,
                                  pressed && styles.pressed,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.priceChipText,
                                    cand.value === result.bestPrice &&
                                      styles.priceChipTextPrimary,
                                  ]}
                                >
                                  {formatRupiah(cand.value)}
                                </Text>
                              </Pressable>
                            ))}
                          </ScrollView>
                        </View>
                      )}

                      <View style={styles.resultActions}>
                        <Pressable
                          onPress={handleRetry}
                          style={({ pressed }) => [styles.retryBtn, pressed && styles.pressed]}
                        >
                          <Ionicons name="refresh" size={17} color={colors.textSecondary} />
                          <Text style={styles.retryBtnText}>Foto Ulang</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => handlePickPrice(result.candidates[0].value)}
                          style={({ pressed }) => [
                            styles.usePriceBtn,
                            pressed && styles.pressed,
                          ]}
                        >
                          <Ionicons name="checkmark" size={18} color={colors.white} />
                          <Text style={styles.usePriceBtnText}>
                            Pakai {formatRupiah(result.candidates[0].value)}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : (
                    <View style={styles.stateBox}>
                      <Ionicons name="search-outline" size={30} color={colors.textMuted} />
                      <Text style={styles.stateTitle}>Angka harga belum terbaca</Text>
                      <Text style={styles.stateSub}>
                        Coba dekatkan kamera ke label harga dan pastikan tulisan tidak buram.
                      </Text>
                      <Pressable
                        onPress={handleRetry}
                        style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
                      >
                        <Ionicons name="camera-outline" size={18} color={colors.white} />
                        <Text style={styles.primaryBtnText}>Foto Ulang</Text>
                      </Pressable>
                    </View>
                  )
                ) : (
                  <View style={styles.captureBox}>
                    <Pressable
                      onPress={() => {
                        void handleCapture();
                      }}
                      style={({ pressed }) => [styles.captureBtn, pressed && styles.pressed]}
                    >
                      <Ionicons name="scan" size={20} color={colors.white} />
                      <Text style={styles.captureBtnText}>Baca Harga</Text>
                    </Pressable>
                    <Text style={styles.captureHint}>
                      Tips: foto lurus tepat di angka harga rak supaya akurat.
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </>
        )}
      </View>
    </Modal>
  );
}

const CORNER_SIZE = 24;
const CORNER_THICKNESS = 4;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#1C1917',
  },
  scrimTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 130,
    backgroundColor: 'rgba(28,25,23,0.45)',
  },
  scrimBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 220,
    backgroundColor: 'rgba(28,25,23,0.5)',
  },
  overlay: {
    flex: 1,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    gap: 10,
  },
  titlePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(28,25,23,0.68)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    flexShrink: 1,
  },
  titleText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.white,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(28,25,23,0.68)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnActive: {
    backgroundColor: '#FDE047',
  },
  centerZone: {
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 22,
  },
  tagFrame: {
    width: '100%',
    maxWidth: 320,
    height: 120,
    borderRadius: 16,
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
    borderTopLeftRadius: 14,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
    borderTopRightRadius: 14,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: CORNER_THICKNESS,
    borderLeftWidth: CORNER_THICKNESS,
    borderBottomLeftRadius: 14,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
    borderBottomRightRadius: 14,
  },
  tipPill: {
    backgroundColor: 'rgba(28,25,23,0.68)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  tipText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
  bottomPanel: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: 20,
    paddingTop: 18,
  },
  captureBox: {
    gap: 10,
    alignItems: 'center',
  },
  captureBtn: {
    width: '100%',
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  captureBtnText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '700',
  },
  captureHint: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  stateBox: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  stateTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  stateSub: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  errorText: {
    fontSize: 13,
    color: colors.danger,
    textAlign: 'center',
    lineHeight: 19,
  },
  primaryBtn: {
    width: '100%',
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: 4,
  },
  primaryBtnText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
  },
  resultBox: {
    gap: 10,
  },
  resultHeading: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    textAlign: 'center',
  },
  resultBest: {
    fontSize: 30,
    fontWeight: '800',
    color: colors.primaryDark,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  chipsWrap: {
    gap: 6,
  },
  chipsLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  chipsRow: {
    gap: 8,
    paddingHorizontal: 2,
  },
  priceChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  priceChipPrimary: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryBorder,
  },
  priceChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  priceChipTextPrimary: {
    color: colors.primaryDark,
  },
  resultActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  retryBtn: {
    height: 48,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  retryBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  usePriceBtn: {
    flex: 1,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  usePriceBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.white,
    fontVariant: ['tabular-nums'],
  },
  fallbackWrap: {
    flex: 1,
    backgroundColor: colors.bg,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  fallbackCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  fallbackTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  fallbackDesc: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  fallbackBtn: {
    width: '100%',
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  fallbackBtnText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
  },
  fallbackSecondaryBtn: {
    width: '100%',
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackSecondaryText: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.85,
  },
});
