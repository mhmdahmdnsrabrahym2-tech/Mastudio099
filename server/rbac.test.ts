import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { RbacService } from './rbac';

function makeTempRbac() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ma-rbac-test-'));
  const dbPath = path.join(dir, 'rbac.json');
  const service = new RbacService(dbPath, {
    superAdminPassword: 'SuperSecret!2026_Test',
    assistantAdminPassword: 'AssistantSecret!2026_Test',
  });
  return { service, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

test('1 & 2 & 3: General registration creates CUSTOMER and supports email and phone login', () => {
  const { service, cleanup } = makeTempRbac();
  try {
    const regEmail = service.registerCustomer({
      displayName: 'Karim Architect',
      email: 'karim@studio.eg',
      password: 'Password123!',
    });
    assert.equal(regEmail.ok, true);
    if (regEmail.ok) {
      assert.equal(regEmail.user.role, 'customer');
    }

    const regPhone = service.registerCustomer({
      displayName: 'Nour Developer',
      phone: '+201001234567',
      password: 'Password123!',
    });
    assert.equal(regPhone.ok, true);
    if (regPhone.ok) {
      assert.equal(regPhone.user.role, 'customer');
    }

    const emailLogin = service.authenticate({
      identifier: 'karim@studio.eg',
      password: 'Password123!',
    });
    assert.equal(emailLogin.ok, true);
    if (emailLogin.ok) {
      assert.equal(emailLogin.user.role, 'customer');
      assert.equal(emailLogin.redirectTo, '/account');
    }

    const phoneLogin = service.authenticate({
      identifier: '+201001234567',
      password: 'Password123!',
    });
    assert.equal(phoneLogin.ok, true);
    if (phoneLogin.ok) {
      assert.equal(phoneLogin.user.role, 'customer');
      assert.equal(phoneLogin.redirectTo, '/account');
    }

    // Cannot hijack admin email via registration
    const hijack = service.registerCustomer({
      displayName: 'Fake Admin',
      email: 'mastudio@gmail.com',
      password: 'Password123!',
    });
    assert.equal(hijack.ok, false);
    if (!hijack.ok) {
      assert.equal(hijack.status, 409);
    }
  } finally {
    cleanup();
  }
});

test('4 & 5 & 6: Super admin and assistant admin authenticate accurately and wrong passwords fail', () => {
  const { service, cleanup } = makeTempRbac();
  try {
    const superLogin = service.authenticate({
      identifier: 'mastudio@gmail.com',
      password: 'SuperSecret!2026_Test',
    });
    assert.equal(superLogin.ok, true);
    if (superLogin.ok) {
      assert.equal(superLogin.user.role, 'super_admin');
      assert.equal(superLogin.user.display_name, 'MOHAMMED AHMED');
      assert.equal(superLogin.redirectTo, '/admin/dashboard');
    }

    const asstLogin = service.authenticate({
      identifier: 'ceomastudio',
      password: 'AssistantSecret!2026_Test',
    });
    assert.equal(asstLogin.ok, true);
    if (asstLogin.ok) {
      assert.equal(asstLogin.user.role, 'assistant_admin');
      assert.equal(asstLogin.user.display_name, 'CEO ASSISTANT');
      assert.equal(asstLogin.redirectTo, '/assistant/dashboard');
    }

    const badPass = service.authenticate({
      identifier: 'mastudio@gmail.com',
      password: 'WrongPassword!',
    });
    assert.equal(badPass.ok, false);
    if (!badPass.ok) {
      assert.equal(badPass.status, 401);
    }
  } finally {
    cleanup();
  }
});

test('7 & 8 & 9: RBAC denies privilege escalation, cross-admin modification, and self-role-change', () => {
  const { service, cleanup } = makeTempRbac();
  try {
    const reg = service.registerCustomer({
      displayName: 'Customer One',
      email: 'cust@example.com',
      password: 'Password123!',
    });
    assert.equal(reg.ok, true);
    if (!reg.ok) return;

    // Customer cannot change their own role
    const selfPromote = service.updateUserRole({
      actorId: reg.user.id,
      actorName: reg.user.display_name,
      actorRole: 'customer',
      targetUserId: reg.user.id,
      nextRole: 'super_admin',
    });
    assert.equal(selfPromote.ok, false);
    if (!selfPromote.ok) assert.equal(selfPromote.status, 403);

    // Assistant cannot access super_admin security settings, activity logs, or modify super_admin
    const asstSettings = service.updateSecuritySettings({
      actorId: 'admin_assistant_ceo',
      actorName: 'CEO ASSISTANT',
      actorRole: 'assistant_admin',
      updates: { lockoutMinutes: 1 },
    });
    assert.equal(asstSettings.ok, false);
    if (!asstSettings.ok) assert.equal(asstSettings.status, 403);

    const asstLogs = service.getActivityLogs(
      'admin_assistant_ceo',
      'CEO ASSISTANT',
      'assistant_admin',
    );
    assert.equal(asstLogs.ok, false);

    const asstModSuper = service.updateUserStatus({
      actorId: 'admin_assistant_ceo',
      actorName: 'CEO ASSISTANT',
      actorRole: 'assistant_admin',
      targetUserId: 'admin_super_mohammed',
      status: 'suspended',
    });
    assert.equal(asstModSuper.ok, false);
    if (!asstModSuper.ok) assert.equal(asstModSuper.status, 403);

    // Super admin cannot change their own role
    const superSelfChange = service.updateUserRole({
      actorId: 'admin_super_mohammed',
      actorName: 'MOHAMMED AHMED',
      actorRole: 'super_admin',
      targetUserId: 'admin_super_mohammed',
      nextRole: 'customer',
    });
    assert.equal(superSelfChange.ok, false);

    // Super admin CAN read activity logs and see security violations recorded
    const logs = service.getActivityLogs('admin_super_mohammed', 'MOHAMMED AHMED', 'super_admin');
    assert.equal(logs.ok, true);
    if (logs.ok) {
      assert.ok(logs.logs.some((l) => l.action === 'SECURITY_VIOLATION'));
    }
  } finally {
    cleanup();
  }
});

test('10 & 11: Session lookup preserves valid session and logout invalidates it', () => {
  const { service, cleanup } = makeTempRbac();
  try {
    const login = service.authenticate({
      identifier: 'ceomastudio',
      password: 'AssistantSecret!2026_Test',
    });
    assert.equal(login.ok, true);
    if (!login.ok) return;

    const restored = service.getSession(login.session.token);
    assert.ok(restored);
    assert.equal(restored?.user.role, 'assistant_admin');

    service.invalidateSession(login.session.token);
    const afterLogout = service.getSession(login.session.token);
    assert.equal(afterLogout, null);
  } finally {
    cleanup();
  }
});
