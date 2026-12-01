/**
 * MTC AI Marketing Hub — Phase 7 Deployment & Smoke-Test Verifier
 *
 * Usage:
 *   node scripts/verify-deployment.mjs http://localhost:3000
 *   node scripts/verify-deployment.mjs https://your-staging-domain.vercel.app
 *
 * Verifies:
 *  - Public health, legal/PDPA, Meta data-deletion, and entitlement endpoints return 200 OK
 *  - Privileged Super Admin APIs reject unauthenticated requests with 401
 *  - Reports current safety flags (Paid AI, Live Telegram, Live Payment Gateway)
 */

const baseUrl = (process.argv[2] || 'http://localhost:3000').replace(/\/$/, '');

const PUBLIC_GET_ROUTES = [
  '/api/health',
  '/api/entitlements',
  '/privacy',
  '/terms',
  '/data-deletion',
  '/api/compliance/meta-data-deletion',
];

const PROTECTED_ADMIN_ROUTES = [
  '/api/admin/overview',
  '/api/admin/health',
  '/api/admin/billing',
  '/api/admin/customers',
  '/api/admin/operations',
  '/api/admin/support',
];

async function run() {
  console.log(`=== MTC AI Marketing Hub Deployment Smoke Test ===\nTarget: ${baseUrl}\n`);
  let failures = 0;

  for (const route of PUBLIC_GET_ROUTES) {
    try {
      const r = await fetch(`${baseUrl}${route}`, { redirect: 'manual' });
      if (r.status === 200) {
        console.log(`PASS [PUBLIC 200] ${route}`);
      } else {
        failures++;
        console.error(`FAIL [PUBLIC] ${route} -> status ${r.status}`);
      }
    } catch (err) {
      failures++;
      console.error(`FAIL [NETWORK] ${route} -> ${err.message}`);
    }
  }

  for (const route of PROTECTED_ADMIN_ROUTES) {
    try {
      const r = await fetch(`${baseUrl}${route}`, { redirect: 'manual' });
      if (r.status === 401 || r.status === 403) {
        console.log(`PASS [ADMIN GUARD ${r.status}] ${route}`);
      } else {
        failures++;
        console.error(`FAIL [ADMIN GUARD] ${route} -> expected 401/403, got ${r.status}`);
      }
    } catch (err) {
      failures++;
      console.error(`FAIL [NETWORK] ${route} -> ${err.message}`);
    }
  }

  // Test Meta Data Deletion POST callback
  try {
    const r = await fetch(`${baseUrl}/api/compliance/meta-data-deletion`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ signed_request: 'smoke-test-payload' }),
    });
    const j = await r.json().catch(() => null);
    if (r.status === 200 && j?.confirmation_code && j?.url?.includes('/data-deletion?code=')) {
      console.log(`PASS [META DATA DELETION] confirmation_code=${j.confirmation_code}`);
    } else {
      failures++;
      console.error(`FAIL [META DATA DELETION] status=${r.status}`);
    }
  } catch (err) {
    failures++;
    console.error(`FAIL [META DATA DELETION] ${err.message}`);
  }

  console.log(`\nSafety Flags (Current Shell Env):`);
  console.log(`- ALLOW_PAID_AI_PROVIDERS: ${process.env.ALLOW_PAID_AI_PROVIDERS || 'false (RM0 safe)'}`);
  console.log(`- ALLOW_LIVE_PAYMENT_GATEWAY: ${process.env.ALLOW_LIVE_PAYMENT_GATEWAY || 'false (manual_only)'}`);
  console.log(`- LIVE_TELEGRAM_PA_ENABLED: ${process.env.LIVE_TELEGRAM_PA_ENABLED || 'false (mock_adapter)'}`);
  console.log(`\nSUMMARY: ${failures === 0 ? 'ALL_SMOKE_CHECKS_PASSED' : `${failures}_FAILURES`}`);
  process.exit(failures === 0 ? 0 : 1);
}

run();
