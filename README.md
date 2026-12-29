# SakuScan — Barcode & Price-Tag Shopping Scanner

![Platform](https://img.shields.io/badge/Android-APK%20v1.2.0-15803D?style=flat)
![Expo](https://img.shields.io/badge/Expo-SDK%2058-000020?style=flat)
![React Native](https://img.shields.io/badge/React%20Native-0.88-20232A?style=flat)
![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?style=flat)

**SakuScan** *(Indonesian: "Pocket Scan")* is a mobile shopping assistant built with Expo, React Native, and TypeScript. Scan product barcodes, read shelf price tags with camera OCR, compare prices across different stores, and track your discounted cart total before reaching the register.

> [!TIP]
> **Download Android APK:** Get `SakuScan-v1.2.0.apk` (49.97 MB, `versionCode 3`) from the [latest GitHub Release](https://github.com/Mannnn2121/sakuscan-android/releases/latest).

## Core Tabs

- **Scan** (`ScannerScreen`): Live barcode scanner (`expo-camera`), camera OCR for shelf price tags (`expo-text-extractor`), and manual barcode entry (`ManualBarcodeModal`).
- **Cart** (`CartScreen`): Real-time checkout total, item quantities, per-item discounts, and total savings summary.
- **Catalog** (`CatalogScreen`): Local product database seeded on first launch, with lookup fallback via OpenPrices and web search.

## Settings and Store Profiles

Managed through `StoreContext`, `StoreSelectorModal`, and `DiscountModal`:

| Setting | Options / Behavior |
| --- | --- |
| Multi-store profiles | Ships with 4 built-in stores (`Umum`/General, `Indomaret`, `Alfamart`, `Supermarket`), plus the ability to add and remove custom stores with automatic color tags. |
| Per-store price lookup | Saves separate prices per store for the same barcode and falls back to the General (`Umum`) price if a store has no entry yet. |
| Discount mode | Choose percentage (`%`) or custom final price per cart item, with an option to save the updated base price back into the catalog. |
| Local persistence | Stores catalog, store profiles, cart, and active store selection locally with `AsyncStorage`. |
| Reset default catalog | `resetSeedCatalog()` restores the bundled seed products without resetting app setup. |
| Haptics and permissions | Uses `expo-haptics` for subtle scan/tab feedback and requests camera permission only (`recordAudioAndroid: false`). |

<details>
<summary><strong>Project Structure</strong></summary>

```text
sakuscan-android/
├── assets/                # App icon, adaptive icons, favicon
├── scripts/               # Helper scripts
├── src/
│   ├── components/        # ScannerScreen, CartScreen, CatalogScreen, modals
│   ├── context/           # StoreContext (catalog, stores, cart, AsyncStorage)
│   ├── data/              # seedProducts.ts
│   ├── services/          # productLookup.ts
│   ├── theme/             # Design tokens (colors, spacing, radii)
│   ├── types/             # TypeScript models
│   └── utils/             # Pricing, price OCR, OpenPrices, store helpers, web search, haptics
├── App.tsx                # 3-tab app shell (Scan, Cart, Catalog)
├── app.json               # Expo config (com.sakuscan.app, v1.2.0)
├── eas.json               # EAS Build config
└── package.json
```

</details>

<details>
<summary><strong>Build from Source</strong></summary>

```bash
npm install

# Start Expo dev server
npx expo start

# Type-check TypeScript
npx tsc --noEmit

# Build Android APK using EAS Build
npx eas-cli@latest build -p android --profile preview
```

</details>
