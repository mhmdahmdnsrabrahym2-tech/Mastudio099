import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const rulesContent = fs.readFileSync(rulesPath, 'utf-8');

test('firestore.rules enforces global deny safety net and rules_version 2', () => {
  assert.match(rulesContent, /rules_version\s*=\s*'2'/);
  assert.match(rulesContent, /match\s*\/\{document=\*\*\}\s*\{\s*allow\s+read,\s*write:\s*if\s+false;/);
});

test('firestore.rules protects productAssets and downloadPermissions from non-admin writes', () => {
  assert.match(rulesContent, /match\s*\/productAssets\/\{productId\}/);
  assert.match(rulesContent, /match\s*\/downloadPermissions\/\{permissionId\}/);
  assert.match(rulesContent, /allow create:\s*if\s*isValidId\(permissionId\)\s*&&\s*isAdmin\(\)/);
});

test('firestore.rules blocks fake paid orders by customers on create', () => {
  assert.match(rulesContent, /incoming\(\)\.paymentMode\s*==\s*'test_mode'/);
  assert.match(rulesContent, /incoming\(\)\.paymentStatus\s*==\s*'pending_test'/);
  assert.match(rulesContent, /incoming\(\)\.orderStatus\s*==\s*'pending'/);
});

test('firestore.rules restricts admins, siteSettings, and activityLogs to super_admin', () => {
  assert.match(rulesContent, /function isSuperAdmin\(\)/);
  assert.match(rulesContent, /match\s*\/activityLogs\/\{logId\}/);
  assert.match(rulesContent, /allow update:\s*if\s*false;/);
  assert.match(rulesContent, /allow delete:\s*if\s*false;/);
});

test('firestore.rules validates all collections from blueprint', () => {
  const blueprint = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf-8'));
  const expectedCollections = Object.keys(blueprint.firestore).map((p) => p.split('/')[1]);
  for (const col of expectedCollections) {
    assert.match(rulesContent, new RegExp(`match\\s+\\/${col}\\/`), `Missing match block for ${col}`);
  }
});
