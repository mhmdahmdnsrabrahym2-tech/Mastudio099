import type {
  CartItem,
  CategoryRecord,
  FileFormat,
  Language,
  Product,
  ProductFilterOptions,
} from '../types/marketplace';

export const SUPPORTED_FORMATS: FileFormat[] = [
  'SKP',
  'FBX',
  'OBJ',
  'GLB',
  'GLTF',
  'BLEND',
  'ZIP',
];

export const SUPPORTED_SOFTWARE: string[] = [
  'SketchUp',
  'Blender',
  '3ds Max',
  'Unreal Engine',
  'Cinema 4D',
  'Revit',
  'Rhino',
  'Maya',
];

export const HERO_IMAGE_PATH = '/src/assets/images/hero_egyptian_skyline_1794768934827.jpg';
export const STUDIO_IMAGE_PATH = '/src/assets/images/about_ma_studio_1794768938824.jpg';

export const DEFAULT_CATEGORIES: CategoryRecord[] = [
  {
    id: 'residential',
    slug: 'residential',
    nameEn: 'Residential Buildings',
    nameAr: 'المباني السكنية',
    descriptionEn:
      'Contemporary Egyptian villas, Nile-side residential towers, New Cairo compounds, and courtyard townhouses.',
    descriptionAr:
      'فيلات مصرية معاصرة، أبراج سكنية مطلة على النيل، مجمعات القاهرة الجديدة، ومنازل ذات أفنية داخلية.',
    imageUrl: '/src/assets/images/category_residential_villa_1794768936256.jpg',
    sortOrder: 1,
    active: true,
  },
  {
    id: 'commercial',
    slug: 'commercial',
    nameEn: 'Commercial Buildings',
    nameAr: 'المباني التجارية',
    descriptionEn:
      'Business district towers, corporate headquarters, luxury retail plazas, and mixed-use complexes.',
    descriptionAr:
      'أبراج مناطق الأعمال، المقرات الإدارية، المراكز التجارية الفاخرة، والمجمعات متعددة الاستخدامات.',
    imageUrl: '/src/assets/images/category_commercial_tower_1794768936369.jpg',
    sortOrder: 2,
    active: true,
  },
  {
    id: 'government',
    slug: 'government',
    nameEn: 'Government Buildings',
    nameAr: 'المباني الحكومية',
    descriptionEn:
      'Civic ministries, diplomatic pavilions, municipal courts, and monumental public institutions.',
    descriptionAr:
      'الوزارات، الأجنحة الدبلوماسية، المحاكم والهيئات الرسمية، والمؤسسات العامة الكبرى.',
    imageUrl: '/src/assets/images/hero_egyptian_skyline_1794768934827.jpg',
    sortOrder: 3,
    active: true,
  },
  {
    id: 'mosques',
    slug: 'mosques',
    nameEn: 'Mosques & Religious Buildings',
    nameAr: 'المساجد والمباني الدينية',
    descriptionEn:
      'Contemporary and heritage Egyptian mosques, geometric mashrabiya domes, minarets, and sacred courtyards.',
    descriptionAr:
      'مساجد مصرية معاصرة وتراثية، قباب مشربية هندسية، مآذن، وساحات معمارية روحانية.',
    imageUrl: '/src/assets/images/category_mosque_architecture_1794768937056.jpg',
    sortOrder: 4,
    active: true,
  },
  {
    id: 'schools',
    slug: 'schools',
    nameEn: 'Schools & Educational Buildings',
    nameAr: 'المدارس والمباني التعليمية',
    descriptionEn:
      'University campuses, international schools, architectural research centers, and libraries.',
    descriptionAr:
      'الأحرم الجامعية، المدارس الدولية، مراكز الأبحاث المعمارية، والمكتبات الثقافية.',
    imageUrl: '/src/assets/images/about_ma_studio_1794768938824.jpg',
    sortOrder: 5,
    active: true,
  },
];

export function formatEgp(amount: number, lang: Language): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  const formatted = new Intl.NumberFormat(lang === 'ar' ? 'ar-EG' : 'en-EG', {
    maximumFractionDigits: 0,
  }).format(safe);
  return lang === 'ar' ? `${formatted} ج.م` : `${formatted} EGP`;
}

export function extractTimestampMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'number') return val;
  if (val instanceof Date) return val.getTime();
  if (typeof val === 'object' && val !== null) {
    const maybe = val as { toMillis?: () => number; seconds?: number };
    if (typeof maybe.toMillis === 'function') return maybe.toMillis();
    if (typeof maybe.seconds === 'number') return maybe.seconds * 1000;
  }
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

export function filterAndSortProducts(
  products: Product[],
  options: ProductFilterOptions,
): Product[] {
  const searchLower = options.search.trim().toLowerCase();

  const filtered = products.filter((product) => {
    if (options.category && options.category !== 'all' && product.category !== options.category) {
      return false;
    }
    if (
      options.format &&
      options.format !== 'all' &&
      !product.fileFormats.includes(options.format as FileFormat)
    ) {
      return false;
    }
    if (options.onlyAvailable && !product.available) {
      return false;
    }
    if (searchLower.length > 0) {
      const hay = [
        product.productCode,
        product.nameEn,
        product.nameAr,
        product.descriptionEn,
        product.descriptionAr,
        product.category,
        ...product.softwareCompatibility,
        ...product.fileFormats,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(searchLower)) {
        return false;
      }
    }
    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    switch (options.sortBy) {
      case 'price_asc':
        return a.priceEgp - b.priceEgp;
      case 'price_desc':
        return b.priceEgp - a.priceEgp;
      case 'title': {
        const titleA = options.language === 'ar' ? a.nameAr : a.nameEn;
        const titleB = options.language === 'ar' ? b.nameAr : b.nameEn;
        return titleA.localeCompare(titleB, options.language);
      }
      case 'newest':
      default:
        return extractTimestampMs(b.createdAt) - extractTimestampMs(a.createdAt);
    }
  });

  return sorted;
}

export function calculateCartTotals(items: CartItem[]): {
  itemCount: number;
  subtotalEgp: number;
} {
  const subtotalEgp = items.reduce(
    (sum, item) => sum + (Number.isFinite(item.priceEgp) ? Math.max(0, item.priceEgp) : 0),
    0,
  );
  return {
    itemCount: items.length,
    subtotalEgp,
  };
}

export function sanitizeSlugId(input: string, fallbackPrefix = 'item'): string {
  const clean = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_\-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return clean || `${fallbackPrefix}-${Date.now()}`;
}

export function generateOrderNumber(): string {
  const now = new Date();
  const y = now.getFullYear().toString().slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `MAB-${y}${m}${d}-${rand}`;
}

export interface ProductInputValidation {
  valid: boolean;
  errors: string[];
}

export function validateProductInput(input: {
  productCode: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  category: string;
  softwareCompatibility: string[];
  fileFormats: string[];
  fileSize: string;
  priceEgp: number;
}): ProductInputValidation {
  const errors: string[] = [];
  if (!/^[a-zA-Z0-9_\-]{2,40}$/.test(input.productCode.trim())) {
    errors.push('Product code must be 2-40 alphanumeric, underscore, or hyphen characters.');
  }
  if (input.nameEn.trim().length < 2 || input.nameEn.trim().length > 160) {
    errors.push('English product name must be between 2 and 160 characters.');
  }
  if (input.nameAr.trim().length < 2 || input.nameAr.trim().length > 160) {
    errors.push('Arabic product name must be between 2 and 160 characters.');
  }
  if (input.descriptionEn.trim().length < 10 || input.descriptionEn.trim().length > 5000) {
    errors.push('English description must be between 10 and 5000 characters.');
  }
  if (input.descriptionAr.trim().length < 10 || input.descriptionAr.trim().length > 5000) {
    errors.push('Arabic description must be between 10 and 5000 characters.');
  }
  if (!/^[a-z0-9_\-]{1,64}$/.test(input.category.trim())) {
    errors.push('Category slug is invalid.');
  }
  if (input.softwareCompatibility.length === 0 || input.softwareCompatibility.length > 12) {
    errors.push('Select between 1 and 12 compatible software platforms.');
  }
  if (input.fileFormats.length === 0 || input.fileFormats.length > 10) {
    errors.push('Select between 1 and 10 supported file formats.');
  }
  if (input.fileSize.trim().length < 1 || input.fileSize.trim().length > 40) {
    errors.push('File size label is required (max 40 characters).');
  }
  if (!Number.isFinite(input.priceEgp) || input.priceEgp < 0 || input.priceEgp > 10000000) {
    errors.push('Price in EGP must be between 0 and 10,000,000.');
  }
  return {
    valid: errors.length === 0,
    errors,
  };
}
