/**
 * MTC AI Marketing Hub — Server-Side Plan Entitlements & Domain Rules
 * Source of Truth: Master PRD V4.0 + Confirmed Owner Decisions (1 Dec 2026)
 */

export type PlanCode = 'starter' | 'business' | 'agency';
export type AiRoleCode =
  | 'manager'
  | 'copywriter'
  | 'designer'
  | 'reviewer'
  | 'analyst'
  | 'strategist';

export interface PlanEntitlement {
  id: PlanCode;
  name: string;
  label: string;
  priceMyr: number;
  socialLimit: number;
  contentLimit: number;
  imageLimit: number;
  aiStaffCount: 2 | 6;
  includedAiRoles: AiRoleCode[];
  masterImageIncluded: boolean;
  deterministicResizeIncluded: boolean;
  mandatoryComplianceIncluded: boolean;
  chatCreditsLimit: number;
  multiBrand: boolean;
  advancedAnalytics: boolean;
}

export const PLAN_CATALOG: Record<PlanCode, PlanEntitlement> = {
  starter: {
    id: 'starter',
    name: 'Starter Plan',
    label: 'Starter RM49',
    priceMyr: 49,
    socialLimit: 3,
    contentLimit: 60,
    imageLimit: 60,
    aiStaffCount: 2,
    includedAiRoles: ['manager', 'copywriter'],
    masterImageIncluded: true,
    deterministicResizeIncluded: true,
    mandatoryComplianceIncluded: true,
    chatCreditsLimit: 300,
    multiBrand: false,
    advancedAnalytics: false,
  },
  business: {
    id: 'business',
    name: 'Business Plan',
    label: 'Business RM99',
    priceMyr: 99,
    socialLimit: 10,
    contentLimit: 120,
    imageLimit: 120,
    aiStaffCount: 6,
    includedAiRoles: ['manager', 'copywriter', 'designer', 'reviewer', 'analyst', 'strategist'],
    masterImageIncluded: true,
    deterministicResizeIncluded: true,
    mandatoryComplianceIncluded: true,
    chatCreditsLimit: 900,
    multiBrand: false,
    advancedAnalytics: true,
  },
  agency: {
    id: 'agency',
    name: 'Agency Plan',
    label: 'Agency RM299',
    priceMyr: 299,
    socialLimit: 50,
    contentLimit: 500,
    imageLimit: 500,
    aiStaffCount: 6,
    includedAiRoles: ['manager', 'copywriter', 'designer', 'reviewer', 'analyst', 'strategist'],
    masterImageIncluded: true,
    deterministicResizeIncluded: true,
    mandatoryComplianceIncluded: true,
    chatCreditsLimit: 3000,
    multiBrand: true,
    advancedAnalytics: true,
  },
};

export function isAiRoleEntitled(planCode: PlanCode, roleCode: AiRoleCode): boolean {
  const plan = PLAN_CATALOG[planCode];
  return plan.includedAiRoles.includes(roleCode);
}

export function validateCreditDeduction(
  currentBalance: number,
  deductAmount: number
): { ok: boolean; newBalance?: number; error?: string } {
  if (!Number.isInteger(deductAmount) || deductAmount <= 0) {
    return { ok: false, error: 'Jumlah tolakan kredit mesti integer positif.' };
  }
  if (deductAmount > currentBalance) {
    return {
      ok: false,
      error: `Jumlah tolakan (${deductAmount}) melebihi baki semasa (${currentBalance}). Baki negatif tidak dibenarkan.`,
    };
  }
  return { ok: true, newBalance: currentBalance - deductAmount };
}

export interface ProductImageRef {
  storageKey: string;
  previewUrl: string;
}

export interface BrandProductInput {
  id: string;
  name: string;
  category?: string;
  description: string;
  usp: string;
  price?: string;
  promoOffer?: string;
  url?: string;
  imageUrl?: string;
  images?: ProductImageRef[];
}

export interface BrandProfileInput {
  id: string;
  name: string;
  niche: string;
  description: string;
  website?: string;
  landingPage?: string;
  products: BrandProductInput[];
  audience: string;
  primaryObjective: string;
  painPoints?: string;
  interests?: string;
  targetLocation?: string;
  contentPillars: string[];
  language: string;
  customLanguage?: string;
  tone: string;
  customTone?: string;
  cta: string;
  logoUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  visualStyle?: string;
  exampleContent?: string;
  whatsappLink?: string;
  telegramLink?: string;
  otherCtaLinks?: string;
  prohibitedClaims: string;
  restrictedWords: string;
  topicsToAvoid: string;
  industryCompliance: string;
  aiAdditionalInstructions: string;
}

export function calculateBrandCompleteness(brand: BrandProfileInput) {
  const validProducts = (brand.products || []).filter(
    (p) => p.name.trim() && p.description.trim() && p.usp.trim()
  ).length;
  const effLang = brand.language === 'Custom' ? (brand.customLanguage || '').trim() : brand.language.trim();
  const effTone = brand.tone === 'Custom' ? (brand.customTone || '').trim() : brand.tone.trim();

  const checks = [
    { key: 'name', label: 'Nama Jenama', done: Boolean(brand.name.trim()), section: 'identity' },
    { key: 'niche', label: 'Industri / Niche Bisnes', done: Boolean(brand.niche.trim()), section: 'identity' },
    { key: 'description', label: 'Penerangan Bisnes', done: Boolean(brand.description.trim()), section: 'identity' },
    { key: 'products', label: 'Min. 1 Produk/Servis lengkap', done: validProducts >= 1, section: 'products' },
    { key: 'audience', label: 'Sasaran Audiens', done: Boolean(brand.audience.trim()), section: 'audience' },
    { key: 'primaryObjective', label: 'Objektif Pemasaran Utama', done: Boolean(brand.primaryObjective.trim()), section: 'audience' },
    { key: 'language', label: 'Bahasa Kandungan', done: Boolean(effLang), section: 'style' },
    { key: 'tone', label: 'Nada Suara Jenama', done: Boolean(effTone), section: 'style' },
    { key: 'cta', label: 'Call to Action (CTA)', done: Boolean(brand.cta.trim()), section: 'style' },
    { key: 'prohibitedClaims', label: 'Tuntutan Dilarang Bisnes', done: Boolean(brand.prohibitedClaims.trim()), section: 'guardrails' },
    { key: 'restrictedWords', label: 'Perkataan/Frasa Terlarang', done: Boolean(brand.restrictedWords.trim()), section: 'guardrails' },
    { key: 'topicsToAvoid', label: 'Topik Perlu Dielakkan', done: Boolean(brand.topicsToAvoid.trim()), section: 'guardrails' },
    { key: 'industryCompliance', label: 'Pematuhan Industri', done: Boolean(brand.industryCompliance.trim()), section: 'guardrails' },
    { key: 'aiAdditionalInstructions', label: 'Arahan Tambahan AI Staff', done: Boolean(brand.aiAdditionalInstructions.trim()), section: 'guardrails' },
  ] as const;

  const completed = checks.filter((c) => c.done).length;
  return {
    checks,
    completed,
    total: checks.length, // 14 required units (3+1+2+3+5)
    percent: Math.round((completed / checks.length) * 100),
  };
}
