/**
 * Master Image & Deterministic Resizing Engine.
 * Generates 1 Master Image per cycle and deterministically resizes it into
 * 1:1, 4:5, 9:16 and 16:9 preserving safe zones and readability at 0 extra image credits.
 */

export type AspectRatioKey = '1:1' | '4:5' | '9:16' | '16:9';

export interface ResizedDerivative {
  aspectRatio: AspectRatioKey;
  width: number;
  height: number;
  safeZoneInsetPct: number;
  extraImageCreditsCharged: 0;
  svgContent: string;
  storageKey: string;
}

export interface MasterImageBundle {
  masterId: string;
  source: 'mock_adapter';
  imageCreditsCharged: 1;
  derivatives: Record<AspectRatioKey, ResizedDerivative>;
}

export const ASPECT_RATIO_SPECS: Record<
  AspectRatioKey,
  { width: number; height: number; safeZoneInsetPct: number; label: string }
> = {
  '1:1': { width: 1080, height: 1080, safeZoneInsetPct: 8, label: 'Feed Square (FB / IG)' },
  '4:5': { width: 1080, height: 1350, safeZoneInsetPct: 8, label: 'Portrait Feed (IG / FB)' },
  '9:16': { width: 1080, height: 1920, safeZoneInsetPct: 12, label: 'Vertical (Reels / TikTok / Stories)' },
  '16:9': { width: 1920, height: 1080, safeZoneInsetPct: 8, label: 'Landscape (Telegram / Web)' },
};

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderSafeZoneSvg(opts: {
  width: number;
  height: number;
  insetPct: number;
  brandName: string;
  title: string;
  subtitle: string;
  primaryColor: string;
  secondaryColor: string;
  ratio: AspectRatioKey;
}): string {
  const padX = Math.round((opts.width * opts.insetPct) / 100);
  const padY = Math.round((opts.height * opts.insetPct) / 100);
  const safeW = opts.width - padX * 2;
  const safeH = opts.height - padY * 2;
  const titleSize = Math.round(Math.min(opts.width, opts.height) * 0.062);
  const subSize = Math.round(titleSize * 0.48);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${opts.width}" height="${opts.height}" viewBox="0 0 ${opts.width} ${opts.height}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0B1020"/>
      <stop offset="55%" stop-color="#1A1538"/>
      <stop offset="100%" stop-color="#0D2534"/>
    </linearGradient>
  </defs>
  <rect width="${opts.width}" height="${opts.height}" fill="url(#bg)"/>
  <rect x="${padX}" y="${padY}" width="${safeW}" height="${safeH}" rx="28" fill="none" stroke="rgba(255,255,255,0.16)" stroke-dasharray="10 10" stroke-width="3"/>
  <text x="${padX + 40}" y="${padY + 75}" fill="${escapeXml(opts.primaryColor)}" font-family="sans-serif" font-size="${subSize}" font-weight="800">${escapeXml(opts.brandName.toUpperCase())}</text>
  <text x="${padX + 40}" y="${Math.round(opts.height * 0.48)}" fill="#F8FAFC" font-family="sans-serif" font-size="${titleSize}" font-weight="900">${escapeXml(opts.title.slice(0, 42))}</text>
  <text x="${padX + 40}" y="${Math.round(opts.height * 0.56)}" fill="#CBD5E1" font-family="sans-serif" font-size="${subSize}" font-weight="600">${escapeXml(opts.subtitle.slice(0, 64))}</text>
  <text x="${padX + 40}" y="${opts.height - padY - 36}" fill="${escapeXml(opts.secondaryColor)}" font-family="sans-serif" font-size="${Math.round(subSize * 0.85)}" font-weight="800">${opts.ratio} SAFE-ZONE • 0 EXTRA IMAGE CREDITS</text>
</svg>`;
}

/**
 * Generates 1 Master Image and 4 deterministic aspect-ratio derivatives (0 extra credits).
 */
export function generateMasterImageAndResizes(params: {
  workspaceId: string;
  masterContentId: string;
  brandName: string;
  title: string;
  subtitle: string;
  primaryColor?: string;
  secondaryColor?: string;
}): MasterImageBundle {
  const primaryColor = params.primaryColor || '#36E6B2';
  const secondaryColor = params.secondaryColor || '#8B5CF6';

  const derivatives = {} as Record<AspectRatioKey, ResizedDerivative>;

  (Object.keys(ASPECT_RATIO_SPECS) as AspectRatioKey[]).forEach((ratio) => {
    const spec = ASPECT_RATIO_SPECS[ratio];
    const safeRatioName = ratio.replace(':', 'x');
    derivatives[ratio] = {
      aspectRatio: ratio,
      width: spec.width,
      height: spec.height,
      safeZoneInsetPct: spec.safeZoneInsetPct,
      extraImageCreditsCharged: 0,
      svgContent: renderSafeZoneSvg({
        width: spec.width,
        height: spec.height,
        insetPct: spec.safeZoneInsetPct,
        brandName: params.brandName || 'MTC Brand',
        title: params.title,
        subtitle: params.subtitle,
        primaryColor,
        secondaryColor,
        ratio,
      }),
      storageKey: `${params.workspaceId}/master/${params.masterContentId}_${safeRatioName}.svg`,
    };
  });

  return {
    masterId: params.masterContentId,
    source: 'mock_adapter',
    imageCreditsCharged: 1,
    derivatives,
  };
}
