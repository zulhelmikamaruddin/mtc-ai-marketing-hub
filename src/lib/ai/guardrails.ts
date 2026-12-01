import type { BrandProfileInput } from '../entitlements/plans';

export interface GuardrailFinding {
  code: string;
  severity: 'block' | 'warn';
  message: string;
}

export interface GuardrailResult {
  passed: boolean;
  blocked: boolean;
  findings: GuardrailFinding[];
}

const SYSTEM_PROHIBITED_PATTERNS: { code: string; pattern: RegExp; message: string }[] = [
  {
    code: 'NO_GUARANTEED_RETURNS',
    pattern: /\b(100%\s*(untung|profit|pasti|jamin)|dijamin\s*(kaya|untung|pulangan)|guaranteed\s*(return|profit|roi)|pulangan\s*tetap)\b/i,
    message: 'Tuntutan keuntungan atau pulangan terjamin melanggar Guardrails Keselamatan Sistem.',
  },
  {
    code: 'ANTI_FRAUD',
    pattern: /\b(skim\s*cepat\s*kaya|testimoni\s*palsu|bukti\s*rekaan|fake\s*screenshot)\b/i,
    message: 'Kandungan disyaki melanggar polisi anti-penipuan sistem.',
  },
  {
    code: 'NO_UNLICENSED_FINANCIAL_ADVICE',
    pattern: /\b(signal\s*pasti\s*profit|nasihat\s*pelaburan\s*peribadi|broker\s*berlesen\s*dijamin)\b/i,
    message: 'Nasihat pelaburan tanpa lesen atau tuntutan broker tidak disahkan disekat.',
  },
];

/**
 * Mandatory server-side safety & compliance check.
 * Runs on ALL plans (Starter, Business, Agency) and cannot be disabled by UI toggles.
 */
export function evaluateContentGuardrails(
  texts: string[],
  brand?: Partial<BrandProfileInput>
): GuardrailResult {
  const combined = texts.filter(Boolean).join('\n');
  const findings: GuardrailFinding[] = [];

  for (const rule of SYSTEM_PROHIBITED_PATTERNS) {
    if (rule.pattern.test(combined)) {
      findings.push({
        code: rule.code,
        severity: 'block',
        message: rule.message,
      });
    }
  }

  // Brand-specific restricted words (comma-separated)
  if (brand?.restrictedWords && brand.restrictedWords.trim().toLowerCase() !== 'tiada') {
    const words = brand.restrictedWords
      .split(/[,;\n]+/)
      .map((w) => w.trim())
      .filter((w) => w.length >= 3 && w.toLowerCase() !== 'tiada');

    for (const word of words) {
      if (combined.toLowerCase().includes(word.toLowerCase())) {
        findings.push({
          code: 'BRAND_RESTRICTED_WORD',
          severity: 'block',
          message: `Mengandungi frasa terlarang jenama: "${word}".`,
        });
      }
    }
  }

  const blocked = findings.some((f) => f.severity === 'block');
  return {
    passed: !blocked,
    blocked,
    findings,
  };
}
