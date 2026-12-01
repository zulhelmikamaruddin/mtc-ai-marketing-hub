import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('Phase 7: Vercel deployment config targets Singapore (sin1) for Malaysia latency', () => {
  const cfg = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
  assert.equal(cfg.framework, 'nextjs');
  assert.ok(Array.isArray(cfg.regions) && cfg.regions.includes('sin1'));
});

test('Phase 7: Middleware exposes PDPA legal pages & lets API routes enforce JSON 401/403 guards', () => {
  const mw = fs.readFileSync('src/middleware.ts', 'utf8');
  assert.ok(mw.includes("pathname.startsWith('/privacy')"));
  assert.ok(mw.includes("pathname.startsWith('/terms')"));
  assert.ok(mw.includes("pathname.startsWith('/data-deletion')"));
  assert.ok(mw.includes("pathname.startsWith('/api/')"));
});

test('Phase 7: Legal pages, Meta callback, Cron template & deployment verifier exist', () => {
  assert.equal(fs.existsSync('src/app/privacy/page.tsx'), true);
  assert.equal(fs.existsSync('src/app/terms/page.tsx'), true);
  assert.equal(fs.existsSync('src/app/data-deletion/page.tsx'), true);
  assert.equal(fs.existsSync('src/app/api/compliance/meta-data-deletion/route.ts'), true);
  assert.equal(fs.existsSync('supabase/cron/0008_phase7_cron_schedules.sql'), true);
  assert.equal(fs.existsSync('scripts/verify-deployment.mjs'), true);
});
