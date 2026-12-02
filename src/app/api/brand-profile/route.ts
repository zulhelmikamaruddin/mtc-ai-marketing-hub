import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireCustomerSession } from '@/lib/auth/guards';
import { calculateBrandCompleteness, type BrandProfileInput } from '@/lib/entitlements/plans';

const ProductSchema = z.object({
  id: z.string().optional(),
  name: z.string().default(''),
  category: z.string().optional().default(''),
  description: z.string().default(''),
  usp: z.string().default(''),
  price: z.string().optional().default(''),
  promoOffer: z.string().optional().default(''),
  url: z.string().optional().default(''),
  imageUrl: z.string().optional().default(''),
});

const BrandProfilePayloadSchema = z.object({
  name: z.string().default(''),
  niche: z.string().default(''),
  description: z.string().default(''),
  website: z.string().optional().default(''),
  landingPage: z.string().optional().default(''),
  products: z.array(ProductSchema).default([]),
  audience: z.string().default(''),
  primaryObjective: z.string().default(''),
  painPoints: z.string().optional().default(''),
  interests: z.string().optional().default(''),
  targetLocation: z.string().optional().default(''),
  contentPillars: z.array(z.string()).default([]),
  language: z.string().default(''),
  customLanguage: z.string().optional().default(''),
  tone: z.string().default(''),
  customTone: z.string().optional().default(''),
  cta: z.string().default(''),
  primaryColor: z.string().optional().default('#36E6B2'),
  secondaryColor: z.string().optional().default('#8B5CF6'),
  visualStyle: z.string().optional().default(''),
  exampleContent: z.string().optional().default(''),
  whatsappLink: z.string().optional().default(''),
  telegramLink: z.string().optional().default(''),
  otherCtaLinks: z.string().optional().default(''),
  prohibitedClaims: z.string().default(''),
  restrictedWords: z.string().default(''),
  topicsToAvoid: z.string().default(''),
  industryCompliance: z.string().default(''),
  aiAdditionalInstructions: z.string().default(''),
});

export async function GET() {
  const session = await requireCustomerSession();
  if (!session.ok) return session.response;

  const { supabase, data: customer } = session;

  const [{ data: versionRow }, { data: productsRows }, { data: pillarsRows }] = await Promise.all([
    supabase
      .from('brand_profile_versions')
      .select('*')
      .eq('workspace_id', customer.workspaceId)
      .eq('is_current', true)
      .order('version', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('products')
      .select('id, name, description, usp, price_display, promo_offer, product_url, image_storage_key')
      .eq('workspace_id', customer.workspaceId)
      .eq('is_active', true)
      .order('created_at', { ascending: true }),
    supabase
      .from('content_pillars')
      .select('name')
      .eq('workspace_id', customer.workspaceId)
      .eq('is_active', true),
  ]);

  const profile: BrandProfileInput = {
    id: customer.workspaceId,
    name: versionRow?.brand_name ?? '',
    niche: versionRow?.niche ?? '',
    description: versionRow?.business_description ?? '',
    website: versionRow?.website_url ?? '',
    landingPage: versionRow?.landing_page_url ?? '',
    products: (productsRows || []).map((p) => ({
      id: p.id,
      name: p.name,
      category: p.promo_offer || '',
      description: p.description,
      usp: p.usp,
      price: p.price_display || '',
      promoOffer: p.promo_offer || '',
      url: p.product_url || '',
      imageUrl: p.image_storage_key || '',
    })),
    audience: versionRow?.target_audience ?? '',
    primaryObjective: versionRow?.primary_objective ?? '',
    painPoints: versionRow?.pain_points ?? '',
    interests: versionRow?.interests ?? '',
    targetLocation: versionRow?.target_location ?? '',
    contentPillars: (pillarsRows || []).map((pl) => pl.name),
    language: versionRow?.language ?? '',
    customLanguage: versionRow?.custom_language ?? '',
    tone: versionRow?.tone ?? '',
    customTone: versionRow?.custom_tone ?? '',
    cta: versionRow?.preferred_cta ?? '',
    primaryColor: versionRow?.primary_color ?? '#36E6B2',
    secondaryColor: versionRow?.secondary_color ?? '#8B5CF6',
    visualStyle: versionRow?.visual_style ?? '',
    exampleContent: versionRow?.example_content ?? '',
    whatsappLink: versionRow?.whatsapp_link ?? '',
    telegramLink: versionRow?.telegram_link ?? '',
    otherCtaLinks: versionRow?.other_cta_links ?? '',
    prohibitedClaims: versionRow?.prohibited_claims ?? '',
    restrictedWords: versionRow?.restricted_words ?? '',
    topicsToAvoid: versionRow?.topics_to_avoid ?? '',
    industryCompliance: versionRow?.industry_compliance ?? '',
    aiAdditionalInstructions: versionRow?.ai_additional_instructions ?? '',
  };

  const completeness = calculateBrandCompleteness(profile);

  return NextResponse.json({
    ok: true,
    source: 'supabase_live',
    workspaceId: customer.workspaceId,
    workspaceCode: customer.workspaceCode,
    planCode: customer.planCode,
    version: versionRow?.version ?? 1,
    profile,
    completeness,
  });
}

export async function PUT(request: NextRequest) {
  const session = await requireCustomerSession();
  if (!session.ok) return session.response;

  const body = await request.json().catch(() => null);
  const parsed = BrandProfilePayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { code: 'VALIDATION_ERROR', message: 'Data Brand Intelligence tidak sah.', issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const { supabase, data: customer } = session;
  const payload = parsed.data;

  const profileInput: BrandProfileInput = {
    id: customer.workspaceId,
    ...payload,
    products: payload.products.map((p, i) => ({
      id: p.id || `prod-${i}`,
      name: p.name,
      category: p.category || p.promoOffer || '',
      description: p.description,
      usp: p.usp,
      price: p.price,
      promoOffer: p.category || p.promoOffer || '',
      url: p.url,
      imageUrl: p.imageUrl || '',
    })),
  };

  const completeness = calculateBrandCompleteness(profileInput);

  // Determine next version number
  const { data: latest } = await supabase
    .from('brand_profile_versions')
    .select('version')
    .eq('workspace_id', customer.workspaceId)
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextVersion = (latest?.version ?? 0) + 1;

  await supabase
    .from('brand_profile_versions')
    .update({ is_current: false })
    .eq('workspace_id', customer.workspaceId)
    .eq('is_current', true);

  const { error: insertErr } = await supabase.from('brand_profile_versions').insert({
    workspace_id: customer.workspaceId,
    version: nextVersion,
    brand_name: payload.name,
    niche: payload.niche,
    business_description: payload.description,
    website_url: payload.website,
    landing_page_url: payload.landingPage,
    target_audience: payload.audience,
    primary_objective: payload.primaryObjective,
    pain_points: payload.painPoints,
    interests: payload.interests,
    target_location: payload.targetLocation,
    language: payload.language,
    custom_language: payload.customLanguage,
    tone: payload.tone,
    custom_tone: payload.customTone,
    preferred_cta: payload.cta,
    primary_color: payload.primaryColor,
    secondary_color: payload.secondaryColor,
    visual_style: payload.visualStyle,
    example_content: payload.exampleContent,
    whatsapp_link: payload.whatsappLink,
    telegram_link: payload.telegramLink,
    other_cta_links: payload.otherCtaLinks,
    prohibited_claims: payload.prohibitedClaims,
    restricted_words: payload.restrictedWords,
    topics_to_avoid: payload.topicsToAvoid,
    industry_compliance: payload.industryCompliance,
    ai_additional_instructions: payload.aiAdditionalInstructions,
    completeness_units: completeness.completed,
    is_current: true,
  });

  if (insertErr) {
    return NextResponse.json(
      { code: 'DB_ERROR', message: insertErr.message },
      { status: 500 }
    );
  }

  // Sync workspace name/industry
  if (payload.name.trim()) {
    await supabase
      .from('workspaces')
      .update({
        name: payload.name.trim(),
        industry: payload.niche.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', customer.workspaceId);
  }

  // Sync products (replace active list for this workspace)
  await supabase.from('products').delete().eq('workspace_id', customer.workspaceId);
  const validProducts = payload.products.filter((p) => p.name.trim() || p.description.trim() || p.usp.trim());
  if (validProducts.length > 0) {
    await supabase.from('products').insert(
      validProducts.map((p) => ({
        workspace_id: customer.workspaceId,
        name: p.name.trim(),
        description: p.description.trim(),
        usp: p.usp.trim(),
        price_display: p.price?.trim() || '',
        promo_offer: (p.category || p.promoOffer || '').trim(),
        product_url: p.url?.trim() || '',
        image_storage_key: p.imageUrl?.trim() || '',
        is_active: true,
      }))
    );
  }

  // Sync content pillars
  await supabase.from('content_pillars').delete().eq('workspace_id', customer.workspaceId);
  const validPillars = payload.contentPillars.map((x) => x.trim()).filter(Boolean);
  if (validPillars.length > 0) {
    await supabase.from('content_pillars').insert(
      validPillars.map((name) => ({
        workspace_id: customer.workspaceId,
        name,
        is_active: true,
      }))
    );
  }

  return NextResponse.json({
    ok: true,
    source: 'supabase_live',
    version: nextVersion,
    profile: profileInput,
    completeness,
  });
}
