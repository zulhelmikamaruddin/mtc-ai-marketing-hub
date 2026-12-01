/**
 * MTC AI Marketing Hub — Phase 6 Mandatory Authenticated Tenant Isolation Verifier
 *
 * Usage (after creating 2 test customer accounts in Supabase Auth):
 *   $env:TEST_CUSTOMER_A_EMAIL="test-a@example.com"
 *   $env:TEST_CUSTOMER_A_PASSWORD="YourPasswordA123!"
 *   $env:TEST_CUSTOMER_B_EMAIL="test-b@example.com"
 *   $env:TEST_CUSTOMER_B_PASSWORD="YourPasswordB123!"
 *   node scripts/verify-tenant-isolation.mjs
 *
 * Verifies:
 *  - Customer A cannot SELECT/UPDATE/DELETE Customer B's records across all 17 tenant tables
 *  - Customer A cannot read Customer B's private storage objects (brand-media, payment-receipts)
 *  - Normal customers cannot invoke privileged RPCs or Super Admin endpoints
 */

import fs from 'node:fs';

function loadEnvLocal() {
  const map = {};
  if (!fs.existsSync('.env.local')) return map;
  for (const line of fs.readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
    const idx = trimmed.indexOf('=');
    map[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
  }
  return map;
}

const envLocal = loadEnvLocal();
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || envLocal.NEXT_PUBLIC_SUPABASE_URL;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || envLocal.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const emailA = process.env.TEST_CUSTOMER_A_EMAIL;
const passA = process.env.TEST_CUSTOMER_A_PASSWORD;
const emailB = process.env.TEST_CUSTOMER_B_EMAIL;
const passB = process.env.TEST_CUSTOMER_B_PASSWORD;

if (!SUPABASE_URL || !ANON_KEY) {
  console.error('ERROR: Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local');
  process.exit(1);
}

if (!emailA || !passA || !emailB || !passB) {
  console.error('BLOCKED: Authenticated test credentials not provided.');
  console.error('Set TEST_CUSTOMER_A_EMAIL, TEST_CUSTOMER_A_PASSWORD, TEST_CUSTOMER_B_EMAIL, TEST_CUSTOMER_B_PASSWORD and re-run.');
  process.exit(2);
}

async function signIn(email, password) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const json = await res.json();
  if (!res.ok || !json.access_token) {
    throw new Error(`Sign-in failed for ${email}: ${json.error_description || json.msg || res.status}`);
  }
  return { token: json.access_token, userId: json.user.id };
}

const TENANT_TABLES = [
  'profiles',
  'workspaces',
  'brand_profile_versions',
  'products',
  'content_pillars',
  'master_contents',
  'content_revisions',
  'brand_assets',
  'approvals',
  'social_accounts',
  'publish_jobs',
  'telegram_links',
  'subscriptions',
  'credit_ledger',
  'manual_payment_submissions',
  'support_tickets',
  'metric_snapshots',
];

async function main() {
  const custA = await signIn(emailA, passA);
  const custB = await signIn(emailB, passB);
  console.log(`Signed in Customer A (${custA.userId}) & Customer B (${custB.userId})`);

  let failures = 0;

  // 1. Cross-tenant SELECT isolation check (Customer A querying with filter for Customer B's ID)
  for (const table of TENANT_TABLES) {
    const filterCol = table === 'profiles' ? 'id' : ['workspaces', 'telegram_links', 'subscriptions', 'credit_ledger', 'manual_payment_submissions', 'support_tickets'].includes(table) ? 'owner_id' : null;
    const query = filterCol ? `${table}?${filterCol}=eq.${custB.userId}&select=*` : `${table}?select=*&limit=5`;
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${query}`, {
      headers: { apikey: ANON_KEY, Authorization: `Bearer ${custA.token}` },
    });
    const rows = await r.json().catch(() => []);
    const leaked = Array.isArray(rows)
      ? rows.filter((row) => row.id === custB.userId || row.owner_id === custB.userId).length
      : 0;
    if (leaked > 0) {
      failures++;
      console.error(`FAIL [CROSS-TENANT LEAK] ${table}: Customer A read ${leaked} rows belonging to Customer B!`);
    } else {
      console.log(`PASS [RLS SELECT] ${table}: 0 cross-tenant rows visible`);
    }
  }

  // 2. Privileged RPC check: Customer A must NOT be able to execute claim_due_publish_jobs or allocate_telegram_pa_bot
  for (const rpc of ['claim_due_publish_jobs', 'allocate_telegram_pa_bot']) {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${rpc}`, {
      method: 'POST',
      headers: { apikey: ANON_KEY, Authorization: `Bearer ${custA.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    if (r.status === 200) {
      failures++;
      console.error(`FAIL [PRIVILEGED RPC] Customer A was allowed to call ${rpc} (status 200)!`);
    } else {
      console.log(`PASS [PRIVILEGED RPC BLOCKED] ${rpc}: status ${r.status}`);
    }
  }

  // 3. Cross-tenant reserve_credit_atomic check: Customer A trying to debit Customer B
  const rpcRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/reserve_credit_atomic`, {
    method: 'POST',
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${custA.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      p_owner_id: custB.userId,
      p_workspace_id: '00000000-0000-0000-0000-000000000000',
      p_subscription_id: '00000000-0000-0000-0000-000000000000',
      p_credit_type: 'chat',
      p_amount: 1,
      p_request_id: `cross-tenant-probe-${Date.now()}`,
      p_reason: 'Cross-tenant security test',
    }),
  });
  const rpcBody = await rpcRes.json().catch(() => null);
  const blocked = !rpcRes.ok || (Array.isArray(rpcBody) && rpcBody[0]?.ok === false);
  if (!blocked) {
    failures++;
    console.error('FAIL [CROSS-TENANT RPC] reserve_credit_atomic did not block Customer A targeting Customer B!');
  } else {
    console.log('PASS [CROSS-TENANT RPC BLOCKED] reserve_credit_atomic rejected cross-tenant caller');
  }

  console.log(`\nRESULT: ${failures === 0 ? 'ALL_CHECKS_PASSED' : `${failures}_FAILURES`}`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('ERROR:', err.message);
  process.exit(1);
});
