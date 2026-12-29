<div align="center">

# 🛒 SakuScan — Asisten Belanja, Barcode & OCR Label Harga

**Aplikasi belanja cerdas berbasis Expo / React Native & TypeScript untuk memindai barcode produk, membaca label harga lewat OCR kamera, mengelola perbandingan harga antar toko, dan menghitung total keranjang beserta diskon secara *real-time*.**

[![Android APK](https://img.shields.io/badge/Android-APK%20v1.2.0-15803D?style=for-the-badge&logo=android&logoColor=white)](https://github.com/Mannnn2121/sakuscan-android/releases/latest)
[![Expo](https://img.shields.io/badge/Expo-SDK%2058-000020?style=for-the-badge&logo=expo&logoColor=white)](https://expo.dev/)
[![React Native](https://img.shields.io/badge/React%20Native-0.88-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://reactnative.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

[📥 **Download APK Terbaru**](https://github.com/Mannnn2121/sakuscan-android/releases/latest) · [✨ Fitur](#-fitur-utama) · [⚙️ Pengaturan](#-panduan-pengaturan) · [🛠️ Build Mandiri](#️-cara-menjalankan--build)

</div>

---

## ✨ Fitur Utama

| Tab | Modul | Fungsi |
| --- | --- | --- |
| **Scan** | `ScannerScreen` | Pemindaian barcode produk *real-time* (`expo-camera`), **OCR Label Harga** langsung dari kamera (`expo-text-extractor`), serta **Input Barcode Manual** (`ManualBarcodeModal`). |
| **Keranjang** | `CartScreen` | Hitung total belanja otomatis, ubah kuantitas (*qty*), atur diskon per item, dan pantau penghematan sebelum sampai kasir. |
| **Katalog** | `CatalogScreen` | Database produk lokal (*seed catalog*) yang otomatis diperbarui serta dukungan pencarian info produk via **OpenPrices** & **Web Search**. |

---

## ⚙️ Panduan Pengaturan

Pengaturan terintegrasi langsung di dalam aplikasi melalui **`StoreContext`**, **`StoreSelectorModal`**, dan **`DiscountModal`**:

| Pengaturan | Pilihan / Detail | Penjelasan |
| --- | --- | --- |
| **Profil Multi-Toko** | `Umum`, `Indomaret`, `Alfamart`, `Supermarket` + *Toko Kustom* | Dilengkapi 4 profil toko bawaan (masing-masing dengan kode warna pembeda) serta kemampuan **menambah & menghapus toko kustom** sesuai tempat belanja favorit. |
| **Harga Spesifik per Toko** | Otomatis + *Fallback* | Menyimpan harga berbeda untuk produk yang sama di tiap toko. Bila sebuah toko belum punya catatan harga, aplikasi otomatis memakai harga **Umum** sebagai *fallback*. |
| **Mode Diskon & Harga** | Persen (`%`) / Harga Kustom | Atur diskon per item di keranjang dengan mode persentase atau nominal harga kustom, lengkap dengan opsi **Simpan Harga Dasar ke Katalog**. |
| **Penyimpanan Offline** | `AsyncStorage` | Seluruh katalog, daftar toko, keranjang, dan pilihan toko aktif tersimpan otomatis di perangkat secara lokal. |
| **Reset Katalog Bawaan** | `resetSeedCatalog()` | Mengembalikan daftar produk bawaan tanpa mengganggu integritas aplikasi. |
| **Umpan Balik Getar (Haptics)** | `expo-haptics` | Memberikan respons getar halus saat berpindah tab atau berhasil memindai produk. |
| **Izin Kamera (Android)** | `CAMERA` *(tanpa rekam audio)* | Hanya meminta izin kamera untuk memindai barcode & membaca label harga (`recordAudioAndroid: false`). |

---

## 🧰 Tech Stack

- **Framework**: Expo SDK 58, React Native 0.88, React 19, TypeScript 6
- **Kamera & OCR**: `expo-camera`, `expo-text-extractor`
- **Penyimpanan & UX**: `@react-native-async-storage/async-storage`, `expo-haptics`, `react-native-safe-area-context`, `@expo/vector-icons`
- **Identitas Aplikasi**: `com.sakuscan.app` (v1.2.0, `versionCode: 3`)

---

## 📂 Struktur Proyek

```text
sakuscan-android/
├── assets/                # Ikon aplikasi, adaptive icon & favicon
├── scripts/               # Utilitas bantu proyek
├── src/
│   ├── components/        # ScannerScreen, CartScreen, CatalogScreen & modal-modal
│   ├── context/           # StoreContext (katalog, toko, keranjang & AsyncStorage)
│   ├── data/              # seedProducts.ts (produk awal lokal)
│   ├── services/          # productLookup.ts
│   ├── theme/             # Design tokens (warna, radius, spasi)
│   ├── types/             # Model TypeScript
│   └── utils/             # Pricing, OCR harga, OpenPrices, multi-store, web search, haptics
├── App.tsx                # Shell navigasi 3 tab (Scan, Keranjang, Katalog)
├── app.json               # Konfigurasi Expo & izin kamera
├── eas.json               # Konfigurasi EAS Build
└── package.json
```

---

## 🛠️ Cara Menjalankan & Build

```bash
# 1. Install dependensi
npm install

# 2. Jalankan Expo Dev Server
npx expo start

# 3. Cek tipe TypeScript
npx tsc --noEmit

# 4. Build APK via EAS Build
npx eas-cli@latest build -p android --profile preview
```

---

## 📥 Download APK

Unduh APK Android siap pasang (**`SakuScan-v1.2.0.apk`**) di halaman [**GitHub Releases**](https://github.com/Mannnn2121/sakuscan-android/releases/latest).
