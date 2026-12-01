import {
  PLAN_CATALOG,
  type BrandProfileInput,
  type PlanCode,
} from '../entitlements/plans.ts';
import { generateAiText } from '../ai/provider.ts';
import { evaluateContentGuardrails } from '../ai/guardrails.ts';
import { buildBrandContextPrompt } from '../ai/staff-engine.ts';

export type NotificationType =
  | 'morning_approval'
  | 'evening_approval'
  | 'publish_success'
  | 'publish_failure'
  | 'pending_approval_reminder'
  | 'low_credit'
  | 'subscription_expiry'
  | 'social_disconnected'
  | 'daily_summary'
  | 'weekly_summary'
  | 'monthly_summary';

export interface TelegramInlineButton {
  text: string;
  callback_data?: string;
  url?: string;
}

export interface TelegramApprovalMessage {
  text: string;
  imagePreviewUrl?: string;
  replyMarkup: {
    inline_keyboard: TelegramInlineButton[][];
  };
}

/**
 * Builds the Telegram Approval Notification with all 5 required inline actions:
 * Approve, Reject, Edit Content, View Captions, Open Customer App.
 */
export function buildTelegramApprovalNotification(params: {
  slotLabel: string;
  brandName: string;
  masterTopic: string;
  platforms: string[];
  captionPreview: string;
  scheduledTimeMyt: string;
  revisionId: string;
  appBaseUrl: string;
  imagePreviewUrl?: string;
}): TelegramApprovalMessage {
  const text = [
    `✨ *Kelulusan Kandungan Diperlukan (${params.slotLabel})*`,
    `🏢 Jenama: *${params.brandName}*`,
    `📌 Topik Master: ${params.masterTopic}`,
    `📱 Platform: ${params.platforms.join(', ')}`,
    `⏰ Jadual Terbit: ${params.scheduledTimeMyt}`,
    ``,
    `📝 *Pratonton Kapsyen:*`,
    params.captionPreview.slice(0, 260),
    ``,
    `🔒 _Kelulusan eksplisit pemilik wajib sebelum diterbitkan._`,
  ].join('\n');

  const cleanBase = params.appBaseUrl.replace(/\/$/, '');
  return {
    text,
    imagePreviewUrl: params.imagePreviewUrl,
    replyMarkup: {
      inline_keyboard: [
        [
          { text: '✅ Approve', callback_data: `app:${params.revisionId}` },
          { text: '❌ Reject', callback_data: `rej:${params.revisionId}` },
        ],
        [
          { text: '✎ Edit Content', callback_data: `edt:${params.revisionId}` },
          { text: '👁 View Captions', callback_data: `cap:${params.revisionId}` },
        ],
        [{ text: '📱 Open Customer App', url: `${cleanBase}/` }],
      ],
    },
  };
}

/**
 * Formats automated marketing summaries & operational alerts, explicitly distinguishing
 * actual DB metrics from simulated / unavailable (N/A) metrics.
 */
export function buildAutomatedNotificationText(params: {
  type: NotificationType;
  brandName: string;
  dataSource: 'actual_db' | 'simulated_staging';
  metrics?: {
    publishedCount?: number;
    pendingApprovalCount?: number;
    failedCount?: number;
    remainingChatCredits?: number;
    views?: number | null;
    engagement?: number | null;
    detail?: string;
  };
}): string {
  const m = params.metrics || {};
  const tag = params.dataSource === 'actual_db' ? 'DATA SEBENAR' : 'SIMULASI / STAGING';
  const viewsText = m.views === undefined || m.views === null ? 'N/A' : m.views.toLocaleString();
  const engText = m.engagement === undefined || m.engagement === null ? 'N/A' : m.engagement.toLocaleString();

  switch (params.type) {
    case 'publish_success':
      return `✅ *Penerbitan Berjaya* (${params.brandName} • ${tag})\n${m.detail || 'Kandungan telah diproses.'}`;
    case 'publish_failure':
      return `⚠️ *Kegagalan Penerbitan* (${params.brandName})\n${m.detail || 'Sila semak Publishing Manager untuk cuba semula.'}`;
    case 'pending_approval_reminder':
      return `⏳ *Peringatan Kelulusan* (${params.brandName})\nTerdapat ${m.pendingApprovalCount ?? 0} draf menunggu kelulusan pemilik.`;
    case 'low_credit':
      return `⚡ *Amaran Baki Kredit Rendah* (${params.brandName})\nBaki AI Chat Credits: ${m.remainingChatCredits ?? 0}. Perintah sistem & laporan kekal percuma.`;
    case 'subscription_expiry':
      return `👑 *Peringatan Langganan* (${params.brandName})\n${m.detail || 'Langganan anda bakal tamat tempoh tidak lama lagi.'}`;
    case 'social_disconnected':
      return `🔗 *Akaun Sosial Terputus* (${params.brandName})\n${m.detail || 'Token OAuth tamat tempoh. Sila sambung semula di aplikasi.'}`;
    case 'daily_summary':
    case 'weekly_summary':
    case 'monthly_summary': {
      const label =
        params.type === 'daily_summary'
          ? 'Laporan Harian'
          : params.type === 'weekly_summary'
            ? 'Laporan Mingguan'
            : 'Laporan Bulanan';
      return [
        `📊 *${label} — ${params.brandName}* (${tag})`,
        `• Diterbitkan: ${m.publishedCount ?? 0}`,
        `• Menunggu Kelulusan: ${m.pendingApprovalCount ?? 0}`,
        `• Gagal: ${m.failedCount ?? 0}`,
        `• Views: ${viewsText} | Engagement: ${engText}`,
        `• Baki Chat Credits: ${m.remainingChatCredits ?? 0}`,
      ].join('\n');
    }
    default:
      return `📢 *Notifikasi ${params.brandName}*\n${m.detail || 'Semak papan pemuka MTC AI Marketing Hub anda.'}`;
  }
}

export interface PaCommandResult {
  replyText: string;
  creditsCharged: 0 | 1;
  action?: 'pause_workspace' | 'resume_workspace' | 'none';
  aiSource?: 'gemini_live' | 'mock_adapter';
}

/**
 * Handles deterministic zero-credit PA commands and bounded 1-credit AI chat.
 */
export async function processTelegramPaInput(params: {
  text: string;
  planCode: PlanCode;
  brand: BrandProfileInput;
  remainingChatCredits: number;
  pendingApprovalsCount: number;
  scheduledTodayCount: number;
  automationPaused: boolean;
  globalEmergencyPause: boolean;
}): Promise<PaCommandResult> {
  const trimmed = params.text.trim();
  const lower = trimmed.toLowerCase();
  const plan = PLAN_CATALOG[params.planCode];

  // Deterministic 0-credit commands (always free even at 0 chat credits)
  if (lower === '/menu' || lower === '/help') {
    return {
      creditsCharged: 0,
      action: 'none',
      replyText: [
        `🤖 *Menu AI Marketing PA — ${params.brand.name || 'Workspace Anda'}*`,
        `Perintah percuma (0 kredit):`,
        `• /today — Semak kandungan & kelulusan hari ini`,
        `• /schedule — Semak jadual penerbitan (09:00 & 20:00 MYT)`,
        `• /status — Status automasi & penerbitan`,
        `• /usage — Baki kuota & AI Chat Credits`,
        `• /report — Ringkasan prestasi terkini`,
        `• /pause atau /resume — Jeda / sambung automasi workspace`,
        `• /brand — Semak jenama aktif (Agency boleh tukar jenama)`,
        ``,
        `💬 Taip soalan pemasaran bebas untuk berbual dengan AI Staff (${plan.aiStaffCount} staf aktif • 1 kredit/mesej).`,
      ].join('\n'),
    };
  }

  if (lower === '/today') {
    return {
      creditsCharged: 0,
      action: 'none',
      replyText: `📅 *Ringkasan Hari Ini (${params.brand.name || 'Workspace'})*\n• Draf menunggu kelulusan: ${params.pendingApprovalsCount}\n• Slot berjadual hari ini: ${params.scheduledTodayCount}/2 (Pagi & Malam)\n• Status automasi: ${params.automationPaused ? 'Dijeda' : 'Aktif'}`,
    };
  }

  if (lower === '/schedule' || lower === '/status') {
    return {
      creditsCharged: 0,
      action: 'none',
      replyText: `⏱ *Status Penerbitan (${params.brand.name || 'Workspace'})*\n• Jadual lalai: 09:00 MYT & 20:00 MYT (maks. 2 kitaran/hari)\n• Automasi Workspace: ${params.automationPaused ? 'Dijeda' : 'Aktif'}\n• Global Emergency Pause: ${params.globalEmergencyPause ? 'AKTIF (Disekat)' : 'Tidak Aktif'}`,
    };
  }

  if (lower === '/usage') {
    return {
      creditsCharged: 0,
      action: 'none',
      replyText: `⚡ *Kuota Langganan (${plan.name})*\n• Had Akaun Sosial: ${plan.socialLimit}\n• Had Master Content: ${plan.contentLimit}/kitaran\n• Had Master Image: ${plan.imageLimit}/kitaran (Resize 0 kredit)\n• Baki AI Chat Credits: ${params.remainingChatCredits}/${plan.chatCreditsLimit}\n• AI Staff Aktif: ${plan.includedAiRoles.join(', ')}`,
    };
  }

  if (lower === '/report') {
    return {
      creditsCharged: 0,
      action: 'none',
      replyText: buildAutomatedNotificationText({
        type: 'daily_summary',
        brandName: params.brand.name || 'Workspace',
        dataSource: 'simulated_staging',
        metrics: {
          publishedCount: 0,
          pendingApprovalCount: params.pendingApprovalsCount,
          failedCount: 0,
          remainingChatCredits: params.remainingChatCredits,
          views: null,
          engagement: null,
        },
      }),
    };
  }

  if (lower === '/pause') {
    return {
      creditsCharged: 0,
      action: 'pause_workspace',
      replyText: `⏸️ Automasi penjanaan harian untuk *${params.brand.name || 'Workspace'}* telah dijeda. Taip /resume untuk sambung semula.`,
    };
  }

  if (lower === '/resume') {
    return {
      creditsCharged: 0,
      action: 'resume_workspace',
      replyText: `▶️ Automasi untuk *${params.brand.name || 'Workspace'}* disambung semula. Kelulusan pemilik kekal wajib sebelum penerbitan.`,
    };
  }

  if (lower === '/brand') {
    return {
      creditsCharged: 0,
      action: 'none',
      replyText: `🏢 Jenama aktif semasa: *${params.brand.name || 'Belum dinamakan'}* (${plan.multiBrand ? 'Agency Multi-Brand disokong' : 'Single-Brand'}).`,
    };
  }

  // Free-text AI Chat (1 credit; stopped gracefully at 0 credits)
  if (params.remainingChatCredits <= 0) {
    return {
      creditsCharged: 0,
      action: 'none',
      replyText: '⚠️ Baki AI Chat Credits anda telah habis (0). Perintah percuma (/today, /usage, /report, /pause, /resume) serta kelulusan kandungan masih berfungsi seperti biasa.',
    };
  }

  const guardCheck = evaluateContentGuardrails([trimmed], params.brand);
  if (guardCheck.blocked) {
    return {
      creditsCharged: 0,
      action: 'none',
      replyText: `🛡️ Permintaan disekat oleh Guardrails Keselamatan Sistem: ${guardCheck.findings[0]?.message}`,
    };
  }

  const aiResp = await generateAiText(
    {
      systemPrompt: `You are MTC AI Marketing PA representing ${plan.includedAiRoles.join(', ')}. Answer concisely in Bahasa Melayu using the Brand Intelligence Profile. Never fabricate live metrics or promise financial returns.`,
      userPrompt: `User question: ${trimmed}\n\nBrand Intelligence:\n${buildBrandContextPrompt(params.brand)}`,
      maxOutputTokens: 450,
    },
    () =>
      `💡 *Cadangan AI Marketing PA (${params.brand.name || 'Jenama Anda'})* [MOCK ADAPTER]:\n` +
      `Berdasarkan objektif *${params.brand.primaryObjective || 'Pertumbuhan Jenama'}* dan nada *${params.brand.tone || 'Friendly'}*:\n` +
      `1. Fokus kepada keunikan produk utama anda.\n` +
      `2. Gunakan 1 Master Image + kapsyen khusus platform.\n` +
      `3. Akhiri dengan CTA: "${params.brand.cta || 'Hubungi kami hari ini'}".`
  );

  return {
    creditsCharged: 1,
    action: 'none',
    aiSource: aiResp.source,
    replyText: aiResp.text,
  };
}
