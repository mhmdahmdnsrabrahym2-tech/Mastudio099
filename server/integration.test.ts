import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { AddressInfo } from 'node:net';
import JSZip from 'jszip';
import { createMarketplaceApp } from './app.ts';

const TEST_SUPER_PASS = `Super-${crypto.randomBytes(12).toString('hex')}!`;
const TEST_ASST_PASS = `Assist-${crypto.randomBytes(12).toString('hex')}!`;

function extractCookie(res: Response): string {
  const setCookie = res.headers.get('set-cookie') || '';
  return setCookie.split(';')[0] || '';
}

test('HTTP RBAC Integration Suite (All 12 Mandatory Cases)', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ma-http-test-'));
  const { app } = createMarketplaceApp({
    rootDir: process.cwd(),
    dataDir: path.join(tmpDir, 'data'),
    uploadsDir: path.join(tmpDir, 'uploads'),
    provision: {
      superAdminPassword: TEST_SUPER_PASS,
      assistantAdminPassword: TEST_ASST_PASS,
    },
  });

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const port = (server.address() as AddressInfo).port;
    const base = `http://127.0.0.1:${port}`;

    // 1. Customer registration creates customer role even if malicious role is injected
    const regEmailRes = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: 'Tariq El-Masry',
        email: 'tariq@example.com',
        password: 'CustomerPass123!',
        role: 'super_admin',
      }),
    });
    assert.equal(regEmailRes.status, 201);
    const regEmailData = (await regEmailRes.json()) as {
      user: { id: string; role: string };
      redirectTo: string;
    };
    assert.equal(regEmailData.user.role, 'customer');
    assert.equal(regEmailData.redirectTo, '/account');

    // Register a second customer using PHONE number
    const regPhoneRes = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: 'Salma Architect',
        phone: '+201099887766',
        password: 'PhonePass123!',
      }),
    });
    assert.equal(regPhoneRes.status, 201);
    const regPhoneData = (await regPhoneRes.json()) as {
      user: { role: string };
      redirectTo: string;
    };
    assert.equal(regPhoneData.user.role, 'customer');
    assert.equal(regPhoneData.redirectTo, '/account');

    // 2. Customer login with email succeeds
    const emailLoginRes = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: 'tariq@example.com',
        password: 'CustomerPass123!',
        rememberMe: true,
      }),
    });
    assert.equal(emailLoginRes.status, 200);
    const custCookie = extractCookie(emailLoginRes);
    const emailLoginData = (await emailLoginRes.json()) as {
      csrfToken: string;
      redirectTo: string;
      user: { role: string };
    };
    assert.equal(emailLoginData.user.role, 'customer');
    assert.equal(emailLoginData.redirectTo, '/account');

    // 3. Customer login with phone number succeeds
    const phoneLoginRes = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: '+20 109 988 7766',
        password: 'PhonePass123!',
      }),
    });
    assert.equal(phoneLoginRes.status, 200);
    const phoneLoginData = (await phoneLoginRes.json()) as {
      redirectTo: string;
      user: { role: string };
    };
    assert.equal(phoneLoginData.user.role, 'customer');
    assert.equal(phoneLoginData.redirectTo, '/account');

    // 4. Super Admin login succeeds -> MOHAMMED AHMED -> /admin/dashboard
    const superLoginRes = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: 'mastudio@gmail.com',
        password: TEST_SUPER_PASS,
      }),
    });
    assert.equal(superLoginRes.status, 200);
    const superCookie = extractCookie(superLoginRes);
    const superData = (await superLoginRes.json()) as {
      csrfToken: string;
      redirectTo: string;
      user: { id: string; display_name: string; role: string };
    };
    assert.equal(superData.user.display_name, 'MOHAMMED AHMED');
    assert.equal(superData.user.role, 'super_admin');
    assert.equal(superData.redirectTo, '/admin/dashboard');

    // 5. Assistant Admin login succeeds -> CEO ASSISTANT -> /assistant/dashboard
    const asstLoginRes = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: 'ceomastudio',
        password: TEST_ASST_PASS,
      }),
    });
    assert.equal(asstLoginRes.status, 200);
    const asstCookie = extractCookie(asstLoginRes);
    const asstData = (await asstLoginRes.json()) as {
      csrfToken: string;
      redirectTo: string;
      user: { id: string; display_name: string; role: string };
    };
    assert.equal(asstData.user.display_name, 'CEO ASSISTANT');
    assert.equal(asstData.user.role, 'assistant_admin');
    assert.equal(asstData.redirectTo, '/assistant/dashboard');

    // 6. Wrong password is rejected cleanly
    const wrongPassRes = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: 'mastudio@gmail.com',
        password: 'WrongPassword123',
      }),
    });
    assert.equal(wrongPassRes.status, 401);

    // 7. Customer cannot access /api/admin/* or /api/assistant/*
    const custAdminOverview = await fetch(`${base}/api/admin/overview`, {
      headers: { Cookie: custCookie },
    });
    assert.equal(custAdminOverview.status, 403);

    const custAssistantOverview = await fetch(`${base}/api/assistant/overview`, {
      headers: { Cookie: custCookie },
    });
    assert.equal(custAssistantOverview.status, 403);

    // 8. Assistant Admin can access assistant overview, CANNOT access Super Admin-only endpoints
    const asstOverviewRes = await fetch(`${base}/api/assistant/overview`, {
      headers: { Cookie: asstCookie },
    });
    assert.equal(asstOverviewRes.status, 200);

    const asstLogsRes = await fetch(`${base}/api/admin/activity-logs`, {
      headers: { Cookie: asstCookie },
    });
    assert.equal(asstLogsRes.status, 403);

    const asstSecurityRes = await fetch(`${base}/api/admin/security-settings`, {
      headers: { Cookie: asstCookie },
    });
    assert.equal(asstSecurityRes.status, 403);

    const asstCreateAsstRes = await fetch(`${base}/api/admin/assistants`, {
      method: 'POST',
      headers: {
        Cookie: asstCookie,
        'x-csrf-token': asstData.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        displayName: 'Rogue',
        username: 'rogueadmin',
        password: 'Password123!',
      }),
    });
    assert.equal(asstCreateAsstRes.status, 403);

    const asstSuspendSuperRes = await fetch(
      `${base}/api/admin/customers/${encodeURIComponent(superData.user.id)}/status`,
      {
        method: 'PATCH',
        headers: {
          Cookie: asstCookie,
          'x-csrf-token': asstData.csrfToken,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: 'suspended' }),
      },
    );
    assert.equal(asstSuspendSuperRes.status, 403);

    // 9. Users cannot change their own role
    const custSelfRoleRes = await fetch(`${base}/api/account/role`, {
      method: 'PATCH',
      headers: {
        Cookie: custCookie,
        'x-csrf-token': emailLoginData.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ role: 'super_admin' }),
    });
    assert.equal(custSelfRoleRes.status, 403);

    const asstSelfRoleRes = await fetch(`${base}/api/admin/users/${asstData.user.id}/role`, {
      method: 'PATCH',
      headers: {
        Cookie: asstCookie,
        'x-csrf-token': asstData.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ role: 'super_admin' }),
    });
    assert.equal(asstSelfRoleRes.status, 403);

    const superSelfRoleRes = await fetch(`${base}/api/admin/users/${superData.user.id}/role`, {
      method: 'PATCH',
      headers: {
        Cookie: superCookie,
        'x-csrf-token': superData.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ role: 'customer' }),
    });
    assert.equal(superSelfRoleRes.status, 400);

    // Verify Super Admin CAN read activity logs (including recorded SECURITY_VIOLATIONs)
    const superLogsRes = await fetch(`${base}/api/admin/activity-logs`, {
      headers: { Cookie: superCookie },
    });
    assert.equal(superLogsRes.status, 200);
    const superLogsData = (await superLogsRes.json()) as {
      logs: Array<{ action: string }>;
    };
    assert.ok(superLogsData.logs.some((l) => l.action === 'SECURITY_VIOLATION'));

    // 10. Page refresh preserves valid session (/api/auth/me)
    const meBeforeLogout = await fetch(`${base}/api/auth/me`, {
      headers: { Cookie: superCookie },
    });
    assert.equal(meBeforeLogout.status, 200);
    const meBeforeData = (await meBeforeLogout.json()) as {
      authenticated: boolean;
      user: { role: string };
    };
    assert.equal(meBeforeData.authenticated, true);
    assert.equal(meBeforeData.user.role, 'super_admin');

    // 11. Logout invalidates the session
    const logoutRes = await fetch(`${base}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: superCookie },
    });
    assert.equal(logoutRes.status, 200);

    const meAfterLogout = await fetch(`${base}/api/auth/me`, {
      headers: { Cookie: superCookie },
    });
    const meAfterData = (await meAfterLogout.json()) as { authenticated: boolean };
    assert.equal(meAfterData.authenticated, false);

    // 12. Sanitized ZIP export does NOT expose admin passwords, hashes, or server-data/rbac.db.json
    const exportRes = await fetch(`${base}/api/export-project`);
    assert.equal(exportRes.status, 200);
    const zipBuffer = Buffer.from(await exportRes.arrayBuffer());
    const zip = await JSZip.loadAsync(zipBuffer);
    const fileNames = Object.keys(zip.files);
    assert.ok(!fileNames.some((n) => n.includes('rbac.db.json')));
    assert.ok(!fileNames.some((n) => n.includes('server-data/')));
    for (const fileName of fileNames) {
      const entry = zip.files[fileName];
      if (!entry.dir && /\.(ts|tsx|js|json|html|md|example)$/.test(fileName)) {
        const content = await entry.async('string');
        assert.ok(!content.includes(TEST_SUPER_PASS), `Leaked test password in ${fileName}`);
        assert.ok(!content.includes(TEST_ASST_PASS), `Leaked assistant password in ${fileName}`);
      }
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
