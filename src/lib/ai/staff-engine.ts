import { z } from 'zod';
import {
  isAiRoleEntitled,
  type AiRoleCode,
  type BrandProfileInput,
  type PlanCode,
} from '../entitlements/plans.ts';
import { evaluateContentGuardrails, type GuardrailResult } from './guardrails.ts';
import { generateAiText, type AiGenerationSource } from './provider.ts';

export type SupportedPlatform = 'facebook' | 'threads' | 'instagram' | 'tiktok' | 'telegram';

export const AI_STAFF_DEFINITIONS: Record<
  AiRoleCode,
  { name: string; responsibility: string; promptVersion: string }
> = {
  manager: {
    name: 'AI Manager',
    responsibility: 'Strategy, 7-day planning & daily topic selection (morning/evening)',
    promptVersion: 'v2.4.1',
  },
  copywriter: {
    name: 'AI Copywriter',
    responsibility: 'Platform-adapted captions, hooks, hashtags & CTA aligned to Brand Intelligence',
    promptVersion: 'v2.5.0',
  },
  designer: {
    name: 'AI Designer',
    responsibility: 'Master visual brief, safe-zone layout & aspect-ratio composition',
    promptVersion: 'v2.1.3',
  },
  reviewer: {
    name: 'AI Reviewer',
    responsibility: 'Compliance, policy flags & mandatory safety checks',
    promptVersion: 'v2.3.8',
  },
  analyst: {
    name: 'AI Analyst',
    responsibility: 'Actual metrics analysis (distinguishing N/A from zero)',
    promptVersion: 'v2.2.0',
  },
  strategist: {
    name: 'AI Strategist',
    responsibility: 'A/B experiments & growth optimization recommendations',
    promptVersion: 'v2.0.4',
  },
};

export const MasterContentOutputSchema = z.object({
  topic: z.string().min(3),
  hook: z.string().min(3),
  mediaBrief: z.string().min(3),
  captions: z.object({
    facebook: z.string().min(5),
    threads: z.string().min(5),
    instagram: z.string().min(5),
    tiktok: z.string().min(5),
    telegram: z.string().min(5),
  }),
  hashtags: z.array(z.string()).default([]),
  cta: z.string().default(''),
});

export interface MasterContentGenerationInput {
  planCode: PlanCode;
  brand: BrandProfileInput;
  slot: 'morning' | 'evening';
  topic?: string;
  style?: string;
  platforms: SupportedPlatform[];
}

export interface MasterContentGenerationResult {
  source: AiGenerationSource;
  model: string;
  promptVersion: string;
  staffExecuted: AiRoleCode[];
  output: z.infer<typeof MasterContentOutputSchema>;
  guardrails: GuardrailResult;
  manualPlatformsNote: string;
  usage: {
    inputTokens: number;
    outputTokens: number;
    estimatedCostMyr: number;
    latencyMs: number;
  };
}

export function buildBrandContextPrompt(brand: BrandProfileInput): string {
  const leadProduct = brand.products[0];
  const effLang = brand.language === 'Custom' ? brand.customLanguage || 'Bahasa Melayu' : brand.language || 'Bahasa Melayu';
  const effTone = brand.tone === 'Custom' ? brand.customTone || 'Friendly' : brand.tone || 'Friendly';

  return [
    `Brand: ${brand.name || 'Unnamed Brand'}`,
    `Niche: ${brand.niche || 'General'}`,
    `Description: ${brand.description || 'N/A'}`,
    `Lead Product: ${leadProduct ? `${leadProduct.name} (USP: ${leadProduct.usp})` : 'N/A'}`,
    `Audience: ${brand.audience || 'General Audience'}`,
    `Primary Objective: ${brand.primaryObjective || 'Brand Awareness'}`,
    `Language: ${effLang} | Tone: ${effTone}`,
    `Preferred CTA: ${brand.cta || 'Hubungi kami hari ini'}`,
    `Prohibited Claims: ${brand.prohibitedClaims || 'Tiada'}`,
    `Restricted Words: ${brand.restrictedWords || 'Tiada'}`,
    `Topics To Avoid: ${brand.topicsToAvoid || 'Tiada'}`,
    `Additional Instructions: ${brand.aiAdditionalInstructions || 'Tiada'}`,
  ].join('\n');
}

export async function runMasterContentCycle(
  input: MasterContentGenerationInput
): Promise<MasterContentGenerationResult> {
  const { planCode, brand, slot, style = 'Santai & Meyakinkan' } = input;
  const brandName = brand.name.trim() || 'Jenama Anda';
  const leadProd = brand.products[0];
  const chosenTopic =
    (input.topic && input.topic.trim()) ||
    `${slot === 'morning' ? 'Tip Pagi' : 'Strategi Malam'}: ${brand.contentPillars[0] || brand.niche || 'Pertumbuhan Bisnes'}`;
  const cta = brand.cta.trim() || 'Klik pautan untuk info lanjut hari ini.';

  // Determine active staff roles allowed by subscription plan
  const staffExecuted: AiRoleCode[] = ['manager', 'copywriter'];
  if (isAiRoleEntitled(planCode, 'designer')) staffExecuted.push('designer');
  if (isAiRoleEntitled(planCode, 'reviewer')) staffExecuted.push('reviewer');

  const systemPrompt = [
    'You are MTC AI Marketing Hub (AI Manager + AI Copywriter + AI Designer + AI Reviewer).',
    'Return strictly valid JSON with keys: topic, hook, mediaBrief, captions {facebook, threads, instagram, tiktok, telegram}, hashtags[], cta.',
    'Follow all Brand Intelligence rules. Never include guaranteed financial returns, fraud, or unlicensed investment advice.',
  ].join(' ');

  const userPrompt = [
    `Slot: ${slot} | Style: ${style} | Topic: ${chosenTopic}`,
    '--- BRAND INTELLIGENCE PROFILE ---',
    buildBrandContextPrompt(brand),
  ].join('\n');

  const aiResp = await generateAiText(
    { systemPrompt, userPrompt, maxOutputTokens: 900 },
    () =>
      JSON.stringify({
        topic: chosenTopic,
        hook: `${chosenTopic} — panduan praktikal untuk ${brand.audience || 'usahawan moden'}.`,
        mediaBrief: `Poster moden dark navy (${brand.primaryColor || '#36E6B2'} & ${brand.secondaryColor || '#8B5CF6'}) untuk ${brandName}, fokus tipografi jelas dalam safe-zone.`,
        captions: {
          facebook: `💡 ${chosenTopic} (${brandName})\n\n1. Fahami keperluan utama ${brand.audience || 'pelanggan anda'}.\n2. Tonjolkan kelebihan: ${leadProd ? leadProd.usp : 'nilai pendidikan & kualiti konsisten'}.\n3. Konsisten setiap hari dan ukur hasilnya.\n\n👉 ${cta}`,
          threads: `${chosenTopic}:\n1. Fahami audiens.\n2. ${leadProd ? leadProd.usp : 'Beri nilai konsisten.'}\n3. Ukur prestasi setiap minggu.\n\n${cta}`,
          instagram: `✨ ${chosenTopic}\n\nSimpan perkongsian ini sebagai rujukan minggu ini! 📌\n\n${cta}\n#${brandName.replace(/\s+/g, '')} #MarketingMalaysia`,
          tiktok: `POV: Cara ${brandName} susun strategi "${chosenTopic}" dengan mudah & konsisten! 🔥 ${cta}`,
          telegram: `📢 *${chosenTopic} — ${brandName}*\n\n• Objektif: ${brand.primaryObjective || 'Pertumbuhan Jenama'}\n• ${cta}`,
        },
        hashtags: [`#${brandName.replace(/\s+/g, '')}`, '#PemasaranDigital', '#MTCHub'],
        cta,
      })
  );

  let parsedOutput: z.infer<typeof MasterContentOutputSchema>;
  try {
    parsedOutput = MasterContentOutputSchema.parse(JSON.parse(aiResp.text));
  } catch {
    parsedOutput = {
      topic: chosenTopic,
      hook: `${chosenTopic} — ${brandName}`,
      mediaBrief: `Visual rasmi ${brandName} dalam safe-zone.`,
      captions: {
        facebook: `💡 ${chosenTopic} (${brandName}). ${cta}`,
        threads: `${chosenTopic} — ${cta}`,
        instagram: `✨ ${chosenTopic} #MTCHub`,
        tiktok: `Tip ringkas ${chosenTopic} daripada ${brandName}!`,
        telegram: `📢 *${chosenTopic}* — ${cta}`,
      },
      hashtags: ['#MTCHub'],
      cta,
    };
  }

  // Mandatory system-level safety & compliance check (runs on ALL plans including Starter RM49)
  const guardrails = evaluateContentGuardrails(
    [
      parsedOutput.topic,
      parsedOutput.hook,
      parsedOutput.captions.facebook,
      parsedOutput.captions.threads,
      parsedOutput.captions.instagram,
      parsedOutput.captions.tiktok,
      parsedOutput.captions.telegram,
    ],
    brand
  );

  return {
    source: aiResp.source,
    model: aiResp.model,
    promptVersion: AI_STAFF_DEFINITIONS.copywriter.promptVersion,
    staffExecuted,
    output: parsedOutput,
    guardrails,
    manualPlatformsNote: 'Facebook Personal & Facebook Group kekal tugasan penerbitan manual.',
    usage: {
      inputTokens: aiResp.inputTokens,
      outputTokens: aiResp.outputTokens,
      estimatedCostMyr: aiResp.estimatedCostMyr,
      latencyMs: aiResp.latencyMs,
    },
  };
}
