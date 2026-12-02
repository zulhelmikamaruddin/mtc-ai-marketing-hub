import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireCustomerSession } from '@/lib/auth/guards';
import { PLAN_CATALOG, type BrandProfileInput } from '@/lib/entitlements/plans';
import { runMasterContentCycle, type SupportedPlatform } from '@/lib/ai/staff-engine';
import { generateMasterImageAndResizes, type AspectRatioKey } from '@/lib/ai/image-engine';
import {
  canRunDailyMasterCycle,
  computeRevisionHash,
  DAILY_MAX_MASTER_CYCLES_PER_BRAND,
} from '@/lib/credits/ledger';

const GenerateRequestSchema = z.object({
  slot: z.enum(['morning', 'evening']).default('morning'),
  topic: z.string().max(200).optional(),
  style: z.string().max(80).optional(),
  platforms: z
    .array(z.enum(['facebook', 'threads', 'instagram', 'tiktok', 'telegram']))
    .min(1)
    .default(['facebook', 'threads', 'instagram', 'tiktok', 'telegram']),
  requestId: z.string().min(4).max(120).optional(),
});

export async function POST(request: NextRequest) {
  const session = await requireCustomerSession();
  if (!session.ok) return session.response;

  const body = await request.json().catch(() => null);
  const parsed = GenerateRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { code: 'VALIDATION_ERROR', message: 'Input penjanaan kandungan tidak sah.' },
      { status: 400 }
    );
  }

  const { supabase, data: customer } = session;
  if (customer.subscriptionStatus !== 'active' && customer.subscriptionStatus !== 'trial') {
    return NextResponse.json(
      {
        code: 'SUBSCRIPTION_INACTIVE',
        message: 'Langganan anda belum diaktifkan. Sila pilih pelan & hantar rujukan pembayaran manual untuk pengesahan Super Admin.',
      },
      { status: 402 }
    );
  }
  const plan = PLAN_CATALOG[customer.planCode];
  const todayIso = new Date().toISOString().slice(0, 10);
  const reqId = parsed.data.requestId || `gen_${customer.workspaceId.slice(0, 8)}_${Date.now()}`;

  // 1. Enforce max 2 Master Content cycles per brand per day (morning & evening)
  const { count: todayCount } = await supabase
    .from('master_contents')
    .select('id', { count: 'exact', head: true })
    .eq('workspace_id', customer.workspaceId)
    .eq('scheduled_date', todayIso);

  const dailyCheck = canRunDailyMasterCycle(todayCount ?? 0, DAILY_MAX_MASTER_CYCLES_PER_BRAND);
  if (!dailyCheck.allowed) {
    return NextResponse.json(
      { code: 'DAILY_LIMIT_REACHED', message: dailyCheck.error },
      { status: 429 }
    );
  }

  // 2. Enforce monthly subscription quota across all workspaces owned by this customer (Agency shared quota)
  const monthStart = `${todayIso.slice(0, 7)}-01`;
  const { data: ownerWorkspaces } = await supabase
    .from('workspaces')
    .select('id')
    .eq('owner_id', customer.userId);
  const ownerWsIds = (ownerWorkspaces || []).map((w) => w.id);

  const { count: monthlyCount } = await supabase
    .from('master_contents')
    .select('id', { count: 'exact', head: true })
    .in('workspace_id', ownerWsIds.length > 0 ? ownerWsIds : [customer.workspaceId])
    .gte('scheduled_date', monthStart);

  if ((monthlyCount ?? 0) >= plan.contentLimit) {
    return NextResponse.json(
      {
        code: 'MONTHLY_QUOTA_REACHED',
        message: `Kuota bulanan Master Content (${plan.contentLimit}) bagi pelan ${plan.name} telah penuh.`,
      },
      { status: 402 }
    );
  }

  // 3. Load actual saved Brand Intelligence Profile from Supabase
  const [{ data: bp }, { data: prodRows }, { data: pillarRows }] = await Promise.all([
    supabase
      .from('brand_profile_versions')
      .select('*')
      .eq('workspace_id', customer.workspaceId)
      .eq('is_current', true)
      .limit(1)
      .maybeSingle(),
    supabase
      .from('products')
      .select('id, name, description, usp, price_display, promo_offer, product_url')
      .eq('workspace_id', customer.workspaceId)
      .eq('is_active', true),
    supabase
      .from('content_pillars')
      .select('name')
      .eq('workspace_id', customer.workspaceId)
      .eq('is_active', true),
  ]);

  const brand: BrandProfileInput = {
    id: customer.workspaceId,
    name: bp?.brand_name || customer.workspaceName,
    niche: bp?.niche || '',
    description: bp?.business_description || '',
    products: (prodRows || []).map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      usp: p.usp,
      price: p.price_display || '',
      promoOffer: p.promo_offer || '',
      url: p.product_url || '',
    })),
    audience: bp?.target_audience || '',
    primaryObjective: bp?.primary_objective || 'Brand Awareness',
    contentPillars: (pillarRows || []).map((x) => x.name),
    language: bp?.language || 'Bahasa Melayu',
    customLanguage: bp?.custom_language || '',
    tone: bp?.tone || 'Friendly',
    customTone: bp?.custom_tone || '',
    cta: bp?.preferred_cta || '',
    primaryColor: bp?.primary_color || '#36E6B2',
    secondaryColor: bp?.secondary_color || '#8B5CF6',
    prohibitedClaims: bp?.prohibited_claims || 'Tiada',
    restrictedWords: bp?.restricted_words || 'Tiada',
    topicsToAvoid: bp?.topics_to_avoid || 'Tiada',
    industryCompliance: bp?.industry_compliance || 'Tiada',
    aiAdditionalInstructions: bp?.ai_additional_instructions || 'Tiada',
  };

  // 4. Run 6 AI Staff Master Content Engine + Mandatory Guardrails
  const aiResult = await runMasterContentCycle({
    planCode: customer.planCode,
    brand,
    slot: parsed.data.slot,
    topic: parsed.data.topic,
    style: parsed.data.style,
    platforms: parsed.data.platforms as SupportedPlatform[],
  });

  // 5. Persist Master Content + 1 Master Image + 4 Deterministic Resizes (0 extra credits)
  const scheduledTime = parsed.data.slot === 'morning' ? '09:00' : '20:00';
  const masterStatus = aiResult.guardrails.blocked ? 'blocked' : 'in_review';

  const { data: masterRow, error: masterErr } = await supabase
    .from('master_contents')
    .insert({
      workspace_id: customer.workspaceId,
      slot_type: parsed.data.slot,
      scheduled_date: todayIso,
      scheduled_time_myt: scheduledTime,
      pillar: brand.contentPillars[0] || '',
      topic: aiResult.output.topic,
      hook: aiResult.output.hook,
      media_brief: aiResult.output.mediaBrief,
      status: masterStatus,
    })
    .select('id')
    .single();

  if (masterErr || !masterRow) {
    return NextResponse.json(
      { code: 'DB_ERROR', message: masterErr?.message || 'Gagal menyimpan Master Content.' },
      { status: 500 }
    );
  }

  const imageBundle = generateMasterImageAndResizes({
    workspaceId: customer.workspaceId,
    masterContentId: masterRow.id,
    brandName: brand.name,
    title: aiResult.output.topic,
    subtitle: aiResult.output.hook,
    primaryColor: brand.primaryColor,
    secondaryColor: brand.secondaryColor,
  });

  // Upload resized derivatives to Supabase Private Storage (brand-media) & record rows
  const ratioKeys = Object.keys(imageBundle.derivatives) as AspectRatioKey[];
  for (const ratio of ratioKeys) {
    const deriv = imageBundle.derivatives[ratio];
    await supabase.storage
      .from('brand-media')
      .upload(deriv.storageKey, Buffer.from(deriv.svgContent, 'utf-8'), {
        contentType: 'image/svg+xml',
        upsert: true,
      })
      .catch(() => null);

    await supabase.from('image_derivatives').upsert(
      {
        workspace_id: customer.workspaceId,
        master_content_id: masterRow.id,
        aspect_ratio: ratio,
        storage_key: deriv.storageKey,
        crop_metadata: {
          width: deriv.width,
          height: deriv.height,
          safeZoneInsetPct: deriv.safeZoneInsetPct,
          extraImageCreditsCharged: 0,
        },
      },
      { onConflict: 'master_content_id,aspect_ratio' }
    );
  }

  // Insert platform-specific immutable content revisions
  const revisionRows = parsed.data.platforms.map((platform) => {
    const caption = aiResult.output.captions[platform];
    return {
      workspace_id: customer.workspaceId,
      master_content_id: masterRow.id,
      platform,
      version: 1,
      caption,
      hashtags: aiResult.output.hashtags,
      cta: aiResult.output.cta,
      risk_flags: aiResult.guardrails.findings,
      prompt_version: aiResult.promptVersion,
      content_hash: computeRevisionHash({
        platform,
        caption,
        cta: aiResult.output.cta,
        hashtags: aiResult.output.hashtags,
      }),
      status: aiResult.guardrails.blocked ? 'BLOCKED' : 'IN_REVIEW',
    };
  });

  const { data: createdRevisions } = await supabase
    .from('content_revisions')
    .insert(revisionRows)
    .select('id, platform, version, caption, status, content_hash');

  // Record AI run telemetry
  await supabase.from('ai_runs').insert({
    workspace_id: customer.workspaceId,
    role_code: 'copywriter',
    model_name: aiResult.model,
    prompt_version: aiResult.promptVersion,
    input_tokens: aiResult.usage.inputTokens,
    output_tokens: aiResult.usage.outputTokens,
    image_calls: 1,
    estimated_cost_myr: aiResult.usage.estimatedCostMyr,
    latency_ms: aiResult.usage.latencyMs,
    status: aiResult.guardrails.blocked ? 'blocked' : 'success',
  });

  return NextResponse.json({
    ok: true,
    requestId: reqId,
    masterContentId: masterRow.id,
    generationSource: aiResult.source,
    model: aiResult.model,
    staffExecuted: aiResult.staffExecuted,
    guardrails: aiResult.guardrails,
    output: aiResult.output,
    revisions: createdRevisions || [],
    imageCreditsCharged: 1,
    resizeExtraCredits: 0,
    derivatives: ratioKeys.map((r) => ({
      aspectRatio: r,
      width: imageBundle.derivatives[r].width,
      height: imageBundle.derivatives[r].height,
      storageKey: imageBundle.derivatives[r].storageKey,
    })),
    dailyCyclesUsedToday: (todayCount ?? 0) + 1,
    dailyCyclesMax: DAILY_MAX_MASTER_CYCLES_PER_BRAND,
    livePublishingEnabled: false,
  });
}
