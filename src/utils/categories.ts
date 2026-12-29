import type { CatalogProduct } from '../types/models';

export type ProductCategory =
  | 'Minuman'
  | 'Mi Instan'
  | 'Camilan'
  | 'Susu'
  | 'Kopi & Teh'
  | 'Sembako'
  | 'Perawatan'
  | 'Rumah Tangga'
  | 'Kesehatan'
  | 'Lainnya';

export interface CategoryMeta {
  id: ProductCategory;
  label: string;
  icon: string;
}

export const PRODUCT_CATEGORIES: CategoryMeta[] = [
  { id: 'Minuman', label: 'Minuman', icon: 'water-outline' },
  { id: 'Mi Instan', label: 'Mi Instan', icon: 'restaurant-outline' },
  { id: 'Camilan', label: 'Camilan', icon: 'fast-food-outline' },
  { id: 'Susu', label: 'Susu', icon: 'cafe-outline' },
  { id: 'Kopi & Teh', label: 'Kopi & Teh', icon: 'leaf-outline' },
  { id: 'Sembako', label: 'Sembako', icon: 'nutrition-outline' },
  { id: 'Perawatan', label: 'Perawatan', icon: 'sparkles-outline' },
  { id: 'Rumah Tangga', label: 'Rumah Tangga', icon: 'home-outline' },
  { id: 'Kesehatan', label: 'Kesehatan', icon: 'medkit-outline' },
  { id: 'Lainnya', label: 'Lainnya', icon: 'cube-outline' },
];

const VALID_CATEGORY_IDS = new Set<string>(PRODUCT_CATEGORIES.map((c) => c.id));

const CATEGORY_ORDER_INDEX = new Map<ProductCategory, number>(
  PRODUCT_CATEGORIES.map((c, idx) => [c.id, idx])
);

export function normalizeCategory(raw?: string): ProductCategory {
  if (!raw) return 'Lainnya';
  const trimmed = raw.trim();
  if (VALID_CATEGORY_IDS.has(trimmed)) {
    return trimmed as ProductCategory;
  }
  const lower = trimmed.toLowerCase();
  const match = PRODUCT_CATEGORIES.find((c) => c.id.toLowerCase() === lower);
  return match ? match.id : 'Lainnya';
}

export function getCategoryMeta(category?: string): CategoryMeta {
  const norm = normalizeCategory(category);
  return (
    PRODUCT_CATEGORIES.find((c) => c.id === norm) ??
    PRODUCT_CATEGORIES[PRODUCT_CATEGORIES.length - 1]
  );
}

const KEYWORD_RULES: Array<{ category: ProductCategory; pattern: RegExp }> = [
  {
    category: 'Mi Instan',
    pattern:
      /\b(instant[\s-]?noodle|noodles?|ramen|mi\s?instan|mie\s?instan|mi\s?goreng|mie\s?goreng|mi\s?kuah|mie\s?kuah|indomie|sedaap|pop\s?mie|sarimi|supermi|bihun\s?instan)\b/i,
  },
  {
    category: 'Susu',
    pattern:
      /\b(milks?|dairy|yogurt|yoghurt|yakult|uht|susu|kental\s?manis|keju|cheese|butter|mentega|cream)\b/i,
  },
  {
    category: 'Kopi & Teh',
    pattern:
      /\b(coffee|coffees|kopi|nescafe|kapal\s?api|torabika|tea\s?bag|teh\s?celup|sariwangi|green\s?tea|black\s?tea|instant\s?coffee)\b/i,
  },
  {
    category: 'Minuman',
    pattern:
      /\b(beverage|beverages|drinks?|water|mineral\s?water|juice|soda|cola|isotonic|pocari|teh\s?botol|teh\s?pucuk|floridina|aqua|le\s?minerale|minuman)\b/i,
  },
  {
    category: 'Camilan',
    pattern:
      /\b(snacks?|chips?|chocolates?|chocolate|biscuits?|cookies?|wafers?|candy|candies|sweets?|bread|bakery|cakes?|camilan|biskuit|cokelat|coklat|roti|chitato|silverqueen|oreo|beng[- ]?beng)\b/i,
  },
  {
    category: 'Sembako',
    pattern:
      /\b(cooking\s?oil|oils?|sugar|flour|rice|soy\s?sauce|sauce|condiment|seasoning|spices?|salt|vinegar|minyak\s?goreng|gula|tepung|beras|kecap|saus|sambal|kaldu|royco|bimoli|tropical|gulaku)\b/i,
  },
  {
    category: 'Perawatan',
    pattern:
      /\b(toothpaste|toothbrush|soap|shampoo|deodorant|lotion|tissue|facial|skincare|cosmetic|pasta\s?gigi|sabun|shampo|pepsodent|lifebuoy|pantene|rexona|paseo)\b/i,
  },
  {
    category: 'Rumah Tangga',
    pattern:
      /\b(detergent|dish\s?soap|cleaner|bleach|softener|pewangi|pembersih|deterjen|sunlight|rinso|wipol|karbol)\b/i,
  },
  {
    category: 'Kesehatan',
    pattern:
      /\b(vitamin|supplement|medicine|herbal|antiseptic|obat|tolak\s?angin|kayu\s?putih|enervon|paracetamol|balsem)\b/i,
  },
];

export function inferCategoryFromProductInfo(
  categoriesTags?: string[],
  categoriesText?: string,
  productName?: string
): ProductCategory {
  const haystack = [
    ...(categoriesTags ?? []),
    categoriesText ?? '',
    productName ?? '',
  ]
    .join(' ')
    .replace(/en:|id:/gi, ' ')
    .replace(/[-_]/g, ' ');

  if (!haystack.trim()) return 'Lainnya';

  // Priority check on structured categories first when present
  const structuredOnly = [...(categoriesTags ?? []), categoriesText ?? '']
    .join(' ')
    .replace(/en:|id:/gi, ' ')
    .replace(/[-_]/g, ' ');

  if (structuredOnly.trim()) {
    for (const rule of KEYWORD_RULES) {
      if (rule.pattern.test(structuredOnly)) {
        return rule.category;
      }
    }
  }

  for (const rule of KEYWORD_RULES) {
    if (rule.pattern.test(haystack)) {
      return rule.category;
    }
  }

  return 'Lainnya';
}

export interface CatalogCategorySection {
  category: ProductCategory;
  label: string;
  icon: string;
  count: number;
  minPrice: number;
  maxPrice: number;
  data: CatalogProduct[];
}

export function groupCatalogByCategory(
  products: CatalogProduct[],
  resolvePrice: (product: CatalogProduct) => number
): CatalogCategorySection[] {
  const buckets = new Map<ProductCategory, CatalogProduct[]>();

  for (const product of products) {
    const cat = normalizeCategory(product.category);
    const list = buckets.get(cat);
    if (list) {
      list.push(product);
    } else {
      buckets.set(cat, [product]);
    }
  }

  const sections: CatalogCategorySection[] = [];
  for (const [category, items] of buckets.entries()) {
    let minPrice = Infinity;
    let maxPrice = 0;

    for (const item of items) {
      const p = Math.max(0, Math.round(resolvePrice(item)));
      if (p < minPrice) minPrice = p;
      if (p > maxPrice) maxPrice = p;
    }

    const meta = getCategoryMeta(category);
    sections.push({
      category,
      label: meta.label,
      icon: meta.icon,
      count: items.length,
      minPrice: minPrice === Infinity ? 0 : minPrice,
      maxPrice,
      data: items,
    });
  }

  sections.sort(
    (a, b) =>
      (CATEGORY_ORDER_INDEX.get(a.category) ?? 99) -
      (CATEGORY_ORDER_INDEX.get(b.category) ?? 99)
  );

  return sections;
}
