import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  PLAN_CATALOG,
  isAiRoleEntitled,
  validateCreditDeduction,
  calculateBrandCompleteness,
  type BrandProfileInput,
} from '../src/lib/entitlements/plans.ts';

test('Starter RM49 includes AI Manager + AI Copywriter and retains Master Image, resize & compliance', () => {
  const starter = PLAN_CATALOG.starter;
  assert.equal(starter.priceMyr, 49);
  assert.equal(starter.aiStaffCount, 2);
  assert.deepEqual(starter.includedAiRoles, ['manager', 'copywriter']);
  assert.equal(starter.masterImageIncluded, true);
  assert.equal(starter.deterministicResizeIncluded, true);
  assert.equal(starter.mandatoryComplianceIncluded, true);
  assert.equal(isAiRoleEntitled('starter', 'manager'), true);
  assert.equal(isAiRoleEntitled('starter', 'copywriter'), true);
  assert.equal(isAiRoleEntitled('starter', 'designer'), false);
  assert.equal(isAiRoleEntitled('starter', 'strategist'), false);
});

test('Business RM99 and Agency RM299 include all 6 AI Staff', () => {
  assert.equal(PLAN_CATALOG.business.aiStaffCount, 6);
  assert.equal(PLAN_CATALOG.agency.aiStaffCount, 6);
  assert.equal(PLAN_CATALOG.business.multiBrand, false);
  assert.equal(PLAN_CATALOG.agency.multiBrand, true);
  for (const role of ['manager', 'copywriter', 'designer', 'reviewer', 'analyst', 'strategist'] as const) {
    assert.equal(isAiRoleEntitled('business', role), true);
    assert.equal(isAiRoleEntitled('agency', role), true);
  }
});

test('Credit deduction prevents negative balances and invalid amounts', () => {
  assert.equal(validateCreditDeduction(100, 101).ok, false);
  assert.equal(validateCreditDeduction(100, 0).ok, false);
  assert.equal(validateCreditDeduction(100, -5).ok, false);
  const ok = validateCreditDeduction(100, 40);
  assert.equal(ok.ok, true);
  assert.equal(ok.newBalance, 60);
});

test('Brand Intelligence Profile enforces 14 required units (blank = 0%, full = 100%)', () => {
  const blank: BrandProfileInput = {
    id: 'b0',
    name: '',
    niche: '',
    description: '',
    products: [],
    audience: '',
    primaryObjective: '',
    contentPillars: [],
    language: '',
    tone: '',
    cta: '',
    prohibitedClaims: '',
    restrictedWords: '',
    topicsToAvoid: '',
    industryCompliance: '',
    aiAdditionalInstructions: '',
  };
  const blankRes = calculateBrandCompleteness(blank);
  assert.equal(blankRes.total, 14);
  assert.equal(blankRes.completed, 0);
  assert.equal(blankRes.percent, 0);

  const full: BrandProfileInput = {
    ...blank,
    name: 'Test Brand',
    niche: 'SaaS',
    description: 'AI Marketing',
    products: [{ id: 'p1', name: 'Plan A', description: 'Desc', usp: 'Fast' }],
    audience: 'SMEs',
    primaryObjective: 'Lead Generation',
    language: 'Bahasa Melayu',
    tone: 'Friendly',
    cta: 'Klik sini',
    prohibitedClaims: 'Tiada',
    restrictedWords: 'Tiada',
    topicsToAvoid: 'Tiada',
    industryCompliance: 'Tiada',
    aiAdditionalInstructions: 'Tiada',
  };
  const fullRes = calculateBrandCompleteness(full);
  assert.equal(fullRes.completed, 14);
  assert.equal(fullRes.percent, 100);
});

test('Supabase RLS migration enables RLS on all core tables and enforces AAL2 MFA for Super Admin', () => {
  const rlsSql = fs.readFileSync(
    path.join(process.cwd(), 'supabase', 'migrations', '0002_rls_policies.sql'),
    'utf8'
  );
  const requiredTables = [
    'profiles',
    'admin_users',
    'plan_versions',
    'subscriptions',
    'credit_ledger',
    'workspaces',
    'brand_profile_versions',
    'products',
    'content_pillars',
    'guardrail_rules',
    'system_settings',
    'admin_audit_logs',
  ];
  for (const tbl of requiredTables) {
    assert.ok(
      rlsSql.includes(`ALTER TABLE public.${tbl} ENABLE ROW LEVEL SECURITY;`),
      `Missing RLS enable on ${tbl}`
    );
  }
  assert.ok(rlsSql.includes("'aal2'"), 'Super Admin helper must enforce MFA aal2');
});
