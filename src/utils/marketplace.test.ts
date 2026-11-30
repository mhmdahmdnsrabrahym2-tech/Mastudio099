import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCartTotals,
  filterAndSortProducts,
  formatEgp,
  generateOrderNumber,
  sanitizeSlugId,
  validateProductInput,
} from './marketplace';
import type { Product } from '../types/marketplace';

const sampleProducts: Product[] = [
  {
    id: 'prod-1',
    productCode: 'MAB-RES-001',
    nameEn: 'Zamalek Limestone Residence',
    nameAr: 'فيلا الزمالك الحجرية',
    descriptionEn: 'Detailed 3D residential building with Nile courtyard geometry.',
    descriptionAr: 'نموذج ثلاثي الأبعاد لفيلا سكنية بحجر جيري وفناء داخلي.',
    category: 'residential',
    softwareCompatibility: ['SketchUp', 'Blender'],
    fileFormats: ['SKP', 'BLEND', 'ZIP'],
    fileSize: '850 MB',
    priceEgp: 3500,
    available: true,
    published: true,
    featured: true,
    previewImages: [],
    screenshots: [],
    createdAt: 1000,
  },
  {
    id: 'prod-2',
    productCode: 'MAB-MOS-002',
    nameEn: 'Al-Nour Mashrabiya Mosque',
    nameAr: 'مسجد النور بالمشربية',
    descriptionEn: 'Contemporary mosque asset with geometric dome and courtyard.',
    descriptionAr: 'نموذج مسجد معاصر بقبة هندسية وساحة معمارية.',
    category: 'mosques',
    softwareCompatibility: ['3ds Max', 'Unreal Engine'],
    fileFormats: ['FBX', 'OBJ', 'GLB'],
    fileSize: '1.4 GB',
    priceEgp: 5200,
    available: false,
    published: true,
    featured: false,
    previewImages: [],
    screenshots: [],
    createdAt: 2000,
  },
];

test('formatEgp formats positive numbers and clamps negatives', () => {
  assert.equal(formatEgp(4500, 'en'), '4,500 EGP');
  assert.equal(formatEgp(-100, 'en'), '0 EGP');
  assert.match(formatEgp(4500, 'ar'), /ج\.م$/);
});

test('filterAndSortProducts filters by category, format, availability, and search', () => {
  const byCategory = filterAndSortProducts(sampleProducts, {
    search: '',
    category: 'mosques',
    format: 'all',
    onlyAvailable: false,
    sortBy: 'newest',
    language: 'en',
  });
  assert.equal(byCategory.length, 1);
  assert.equal(byCategory[0].id, 'prod-2');

  const byFormat = filterAndSortProducts(sampleProducts, {
    search: '',
    category: 'all',
    format: 'SKP',
    onlyAvailable: true,
    sortBy: 'price_asc',
    language: 'en',
  });
  assert.equal(byFormat.length, 1);
  assert.equal(byFormat[0].id, 'prod-1');

  const bySearch = filterAndSortProducts(sampleProducts, {
    search: 'مشربية',
    category: 'all',
    format: 'all',
    onlyAvailable: false,
    sortBy: 'newest',
    language: 'ar',
  });
  assert.equal(bySearch.length, 1);
  assert.equal(bySearch[0].id, 'prod-2');
});

test('calculateCartTotals computes item count and subtotal in EGP', () => {
  const result = calculateCartTotals([
    {
      productId: 'p1',
      productCode: 'MAB-1',
      nameEn: 'A',
      nameAr: 'أ',
      category: 'residential',
      priceEgp: 2500,
      fileFormats: ['FBX'],
      fileSize: '500 MB',
    },
    {
      productId: 'p2',
      productCode: 'MAB-2',
      nameEn: 'B',
      nameAr: 'ب',
      category: 'commercial',
      priceEgp: 7500,
      fileFormats: ['GLB'],
      fileSize: '1.1 GB',
    },
  ]);
  assert.deepEqual(result, { itemCount: 2, subtotalEgp: 10000 });
});

test('validateProductInput rejects invalid product codes and short descriptions', () => {
  const bad = validateProductInput({
    productCode: 'invalid code!',
    nameEn: 'X',
    nameAr: 'ي',
    descriptionEn: 'too short',
    descriptionAr: 'قصير',
    category: 'BAD CAT',
    softwareCompatibility: [],
    fileFormats: [],
    fileSize: '',
    priceEgp: -5,
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.length >= 6);

  const good = validateProductInput({
    productCode: 'MAB-COM-010',
    nameEn: 'New Cairo Financial Tower',
    nameAr: 'برج القاهرة الجديدة المالي',
    descriptionEn: 'Complete architectural exterior 3D asset for commercial scenes.',
    descriptionAr: 'نموذج معماري متكامل لبرج تجاري في القاهرة الجديدة.',
    category: 'commercial',
    softwareCompatibility: ['Blender', 'Unreal Engine'],
    fileFormats: ['FBX', 'GLB', 'ZIP'],
    fileSize: '1.8 GB',
    priceEgp: 6800,
  });
  assert.equal(good.valid, true);
  assert.equal(good.errors.length, 0);
});

test('sanitizeSlugId and generateOrderNumber produce valid IDs', () => {
  assert.equal(sanitizeSlugId('  New Cairo Tower! 2026 '), 'new-cairo-tower-2026');
  assert.match(generateOrderNumber(), /^MAB-\d{6}-[A-Z0-9]{4}$/);
});
