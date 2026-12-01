import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireCustomerSession } from '@/lib/auth/guards';
import { evaluateContentGuardrails } from '@/lib/ai/guardrails';
import { computeRevisionHash } from '@/lib/credits/ledger';

const DecisionSchema = z.object({
  revisionId: z.string().uuid(),
  decision: z.enum(['approved', 'rejected']),
  reason: z.string().max(300).optional().default(''),
});

const EditRevisionSchema = z.object({
  revisionId: z.string().uuid(),
  caption: z.string().min(3).max(4000),
  cta: z.string().max(300).optional(),
});

export async function GET() {
  const session = await requireCustomerSession();
  if (!session.ok) return session.response;

  const { supabase, data: customer } = session;

  const [{ data: masters }, { data: revisions }, { data: approvals }] = await Promise.all([
    supabase
      .from('master_contents')
      .select('id, slot_type, scheduled_date, scheduled_time_myt, topic, hook, status, created_at')
      .eq('workspace_id', customer.workspaceId)
      .order('created_at', { ascending: false })
      .limit(25),
    supabase
      .from('content_revisions')
      .select('id, master_content_id, platform, version, caption, cta, hashtags, risk_flags, content_hash, status, created_at')
      .eq('workspace_id', customer.workspaceId)
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('approvals')
      .select('id, revision_id, revision_hash, decision, reason, approved_at')
      .eq('workspace_id', customer.workspaceId)
      .order('approved_at', { ascending: false })
      .limit(50),
  ]);

  return NextResponse.json({
    ok: true,
    workspaceId: customer.workspaceId,
    livePublishingEnabled: false,
    masters: masters || [],
    revisions: revisions || [],
    approvals: approvals || [],
  });
}

/**
 * Explicit Workspace Owner Approval or Rejection (Phase 2 — No Live Publishing).
 */
export async function POST(request: NextRequest) {
  const session = await requireCustomerSession();
  if (!session.ok) return session.response;

  const body = await request.json().catch(() => null);
  const parsed = DecisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { code: 'VALIDATION_ERROR', message: 'Permintaan kelulusan tidak sah.' },
      { status: 400 }
    );
  }

  const { supabase, data: customer } = session;
  const { revisionId, decision, reason } = parsed.data;

  const { data: rev } = await supabase
    .from('content_revisions')
    .select('id, master_content_id, content_hash, status')
    .eq('id', revisionId)
    .eq('workspace_id', customer.workspaceId)
    .maybeSingle();

  if (!rev) {
    return NextResponse.json(
      { code: 'NOT_FOUND', message: 'Semakan kandungan tidak ditemui dalam workspace anda.' },
      { status: 404 }
    );
  }

  if (decision === 'approved' && rev.status === 'BLOCKED') {
    return NextResponse.json(
      {
        code: 'COMPLIANCE_BLOCKED',
        message: 'Kandungan yang disekat oleh Guardrails Keselamatan tidak boleh diluluskan.',
      },
      { status: 422 }
    );
  }

  const { data: approvalRow, error: appErr } = await supabase
    .from('approvals')
    .insert({
      workspace_id: customer.workspaceId,
      revision_id: rev.id,
      revision_hash: rev.content_hash,
      approver_id: customer.userId,
      decision,
      reason,
    })
    .select('id, decision, revision_hash, approved_at')
    .single();

  if (appErr) {
    return NextResponse.json({ code: 'DB_ERROR', message: appErr.message }, { status: 500 });
  }

  const nextStatus = decision === 'approved' ? 'APPROVED' : 'REJECTED';
  await supabase
    .from('content_revisions')
    .update({ status: nextStatus })
    .eq('id', rev.id)
    .eq('workspace_id', customer.workspaceId);

  await supabase
    .from('master_contents')
    .update({ status: decision === 'approved' ? 'approved' : 'rejected', updated_at: new Date().toISOString() })
    .eq('id', rev.master_content_id)
    .eq('workspace_id', customer.workspaceId);

  return NextResponse.json({
    ok: true,
    approval: approvalRow,
    revisionStatus: nextStatus,
    livePublishingEnabled: false,
  });
}

/**
 * Edit Content Revision: creates a new immutable version & invalidates any prior approval.
 */
export async function PATCH(request: NextRequest) {
  const session = await requireCustomerSession();
  if (!session.ok) return session.response;

  const body = await request.json().catch(() => null);
  const parsed = EditRevisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { code: 'VALIDATION_ERROR', message: 'Data suntingan tidak sah.' },
      { status: 400 }
    );
  }

  const { supabase, data: customer } = session;
  const { revisionId, caption, cta } = parsed.data;

  const { data: currentRev } = await supabase
    .from('content_revisions')
    .select('*')
    .eq('id', revisionId)
    .eq('workspace_id', customer.workspaceId)
    .maybeSingle();

  if (!currentRev) {
    return NextResponse.json({ code: 'NOT_FOUND', message: 'Semakan tidak ditemui.' }, { status: 404 });
  }

  const guardrails = evaluateContentGuardrails([caption, cta || currentRev.cta || '']);
  const nextStatus = guardrails.blocked ? 'BLOCKED' : 'IN_REVIEW';
  const newHash = computeRevisionHash({
    platform: currentRev.platform,
    caption,
    cta: cta ?? currentRev.cta ?? '',
    hashtags: currentRev.hashtags || [],
  });

  const { data: newRev, error: insErr } = await supabase
    .from('content_revisions')
    .insert({
      workspace_id: customer.workspaceId,
      master_content_id: currentRev.master_content_id,
      platform: currentRev.platform,
      destination_id: currentRev.destination_id,
      version: (currentRev.version || 1) + 1,
      caption,
      hashtags: currentRev.hashtags || [],
      cta: cta ?? currentRev.cta ?? '',
      risk_flags: guardrails.findings,
      prompt_version: currentRev.prompt_version,
      content_hash: newHash,
      status: nextStatus,
    })
    .select('id, version, caption, content_hash, status')
    .single();

  if (insErr) {
    return NextResponse.json({ code: 'DB_ERROR', message: insErr.message }, { status: 500 });
  }

  // Invalidate prior approval on master content so explicit re-approval is mandatory
  await supabase
    .from('master_contents')
    .update({ status: guardrails.blocked ? 'blocked' : 'in_review', updated_at: new Date().toISOString() })
    .eq('id', currentRev.master_content_id)
    .eq('workspace_id', customer.workspaceId);

  return NextResponse.json({
    ok: true,
    approvalInvalidated: true,
    guardrails,
    revision: newRev,
  });
}
