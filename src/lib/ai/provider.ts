/**
 * Modular AI Provider Adapter (Server-Only).
 * Priority: Google Gemini Free-Tier API (when GEMINI_API_KEY is configured and available)
 * Fallback: Deterministic Mock Adapter (RM0 cost, explicitly tagged `source: 'mock_adapter'`).
 * Never exposes API keys to the frontend and never presents mock output as live AI.
 */

export type AiGenerationSource = 'gemini_live' | 'mock_adapter';

export interface AiTextRequest {
  systemPrompt: string;
  userPrompt: string;
  model?: string;
  maxOutputTokens?: number;
}

export interface AiTextResponse {
  text: string;
  source: AiGenerationSource;
  model: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCostMyr: number;
  latencyMs: number;
}

const DEFAULT_FREE_GEMINI_MODEL = 'gemini-2.0-flash';

export function isGeminiKeyConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(
    key &&
      !key.includes('YOUR_GEMINI_API_KEY') &&
      !key.includes('TAMPAL_GEMINI_API_KEY') &&
      key.trim().length > 10
  );
}

/**
 * Separates Gemini text generation capability from image generation capability.
 * Never assumes a text-generation key includes free image generation.
 */
export function getAiProviderCapabilities() {
  const textKeyConfigured = isGeminiKeyConfigured();
  const paidImageBillingApproved = process.env.ALLOW_PAID_IMAGE_AI === 'true';

  return {
    textGeneration: {
      provider: 'google_gemini',
      model: DEFAULT_FREE_GEMINI_MODEL,
      freeTierEligible: true,
      mode: textKeyConfigured ? ('gemini_live' as const) : ('mock_adapter' as const),
    },
    imageGeneration: {
      provider: 'google_imagen',
      model: 'imagen-3.0-generate',
      freeTierEligible: false,
      paidBillingApproved: paidImageBillingApproved,
      mode: textKeyConfigured && paidImageBillingApproved ? ('gemini_live' as const) : ('mock_adapter' as const),
    },
  };
}

export async function generateAiText(
  req: AiTextRequest,
  mockFallback: () => string
): Promise<AiTextResponse> {
  const started = Date.now();
  const model = req.model || DEFAULT_FREE_GEMINI_MODEL;

  if (typeof window !== 'undefined') {
    throw new Error('SECURITY VIOLATION: AI provider cannot be invoked in browser.');
  }

  if (isGeminiKeyConfigured()) {
    try {
      const apiKey = process.env.GEMINI_API_KEY!.trim();
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: req.systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: req.userPrompt }] }],
          generationConfig: {
            maxOutputTokens: req.maxOutputTokens ?? 900,
            temperature: 0.7,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (res.ok) {
        const json = (await res.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
          usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
        };
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          const inputTokens = json.usageMetadata?.promptTokenCount ?? 0;
          const outputTokens = json.usageMetadata?.candidatesTokenCount ?? 0;
          return {
            text,
            source: 'gemini_live',
            model,
            inputTokens,
            outputTokens,
            // Free-tier RM0 estimate; actual paid billing disabled until Phase 3+/owner approval
            estimatedCostMyr: 0,
            latencyMs: Date.now() - started,
          };
        }
      }
    } catch {
      // Gracefully fall back to clearly labelled mock_adapter
    }
  }

  const mockText = mockFallback();
  return {
    text: mockText,
    source: 'mock_adapter',
    model: 'mock-deterministic-v2',
    inputTokens: Math.ceil((req.systemPrompt.length + req.userPrompt.length) / 4),
    outputTokens: Math.ceil(mockText.length / 4),
    estimatedCostMyr: 0,
    latencyMs: Date.now() - started,
  };
}
