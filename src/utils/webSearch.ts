import { Alert, Linking } from 'react-native';
import { buildPriceSearchUrl, type WebSearchProvider } from './webSearchUrls';

export type { WebSearchProvider };
export { buildPriceSearchUrl };

export async function openPriceReferenceSearch(
  provider: WebSearchProvider,
  productName: string,
  barcode: string
): Promise<void> {
  const query = productName.trim() || barcode.trim();
  if (!query) return;

  const url = buildPriceSearchUrl(provider, query);
  try {
    const supported = await Linking.canOpenURL(url);
    if (!supported) {
      Alert.alert('Tidak bisa membuka browser', 'Pastikan perangkat memiliki browser terpasang.');
      return;
    }
    await Linking.openURL(url);
  } catch {
    Alert.alert('Gagal membuka pencarian', 'Coba periksa koneksi internet dan ulangi lagi.');
  }
}
