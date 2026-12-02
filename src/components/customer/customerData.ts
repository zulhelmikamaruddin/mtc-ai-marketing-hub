import {
  PLAN_CATALOG,
  type AiRoleCode,
  type BrandProfileInput,
  type PlanCode,
} from '@/lib/entitlements/plans';

export interface PlatformMeta {
  id: 'facebook' | 'threads' | 'instagram' | 'tiktok' | 'telegram';
  name: string;
  short: string;
  color: string;
  type: string;
}

export const PLATFORMS: PlatformMeta[] = [
  { id: 'facebook', name: 'Facebook', short: 'FB', color: '#1877F2', type: 'Facebook Page' },
  { id: 'threads', name: 'Threads', short: 'TH', color: '#E2E8F0', type: 'Threads Profile' },
  { id: 'instagram', name: 'Instagram', short: 'IG', color: '#E1306C', type: 'Instagram Pro' },
  { id: 'tiktok', name: 'TikTok', short: 'TT', color: '#00F2EA', type: 'TikTok Business' },
  { id: 'telegram', name: 'Telegram', short: 'TG', color: '#229ED9', type: 'Telegram Channel' },
];

export interface AiStaffItem {
  id: AiRoleCode;
  name: string;
  role: string;
  desc: string;
  active: boolean;
  version: string;
  color: string;
}

export interface SocialAccountItem {
  id: string;
  platform: PlatformMeta['id'];
  handle: string;
  type: string;
  owner: string;
  status: 'Connected' | 'Expiring Soon' | 'Reconnect Required' | 'Disconnected';
  enabled: boolean;
  expiryDays: number;
}

export interface ContentItem {
  id: string;
  revisionId?: string;
  slotLabel: string;
  time: string;
  date: number;
  topic: string;
  title: string;
  subtitle: string;
  visualTheme: 'sales' | 'productivity' | 'strategy';
  status: 'pending' | 'approved' | 'rejected';
  publishState: 'Scheduled' | 'Published';
  platforms: PlatformMeta['id'][];
  accountIds: string[];
  staff: string;
  captions: Record<PlatformMeta['id'], string>;
}

export interface PublishJobItem {
  id: string;
  idempotencyKey: string;
  contentTitle: string;
  platform: PlatformMeta['id'];
  accountHandle: string;
  scheduledTime: string;
  status: 'Scheduled' | 'Publishing' | 'Published' | 'Failed' | 'Paused';
  providerId: string | null;
  errorMsg: string | null;
}

export interface TelegramMessage {
  id: string;
  sender: 'bot' | 'user';
  type: 'briefing' | 'text';
  time: string;
  text: string;
  actioned?: boolean;
  creditTag?: string;
}

export interface CreditLedgerEntry {
  id: string;
  time: string;
  action: string;
  delta: number;
  balance: number;
  type: 'debit' | 'free' | 'topup';
}

export function getMytDates() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const todayDay = now.getDate();
  const monthShortList = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogos', 'Sep', 'Okt', 'Nov', 'Dis'];
  const monthFullList = ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'];
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
  const nextMonthIdx = (month + 1) % 12;
  const nextYear = month === 11 ? year + 1 : year;
  const prevMonthIdx = (month + 11) % 12;
  const prevYear = month === 0 ? year - 1 : year;

  return {
    year,
    month,
    todayDay,
    monthShort: monthShortList[month],
    monthFull: monthFullList[month],
    daysInMonth,
    firstWeekday,
    todayFormatted: `${todayDay} ${monthShortList[month]} ${year}`,
    renewalFormatted: `15 ${monthShortList[nextMonthIdx]} ${nextYear}`,
    prevBillingFormatted: `15 ${monthShortList[prevMonthIdx]} ${prevYear}`,
  };
}

export function createBlankBrandProfile(id = 'brand-live'): BrandProfileInput {
  return {
    id,
    name: '',
    niche: '',
    description: '',
    website: '',
    landingPage: '',
    products: [],
    audience: '',
    primaryObjective: '',
    painPoints: '',
    interests: '',
    targetLocation: '',
    contentPillars: [],
    language: '',
    customLanguage: '',
    tone: '',
    customTone: '',
    cta: '',
    primaryColor: '#36E6B2',
    secondaryColor: '#8B5CF6',
    visualStyle: '',
    exampleContent: '',
    whatsappLink: '',
    telegramLink: '',
    otherCtaLinks: '',
    prohibitedClaims: '',
    restrictedWords: '',
    topicsToAvoid: '',
    industryCompliance: '',
    aiAdditionalInstructions: '',
  };
}

/**
 * Phase 6.1: ZERO prototype / fake customer data.
 * Starts completely blank (0/14 brand profile, 0 socials, 0 content, 0 jobs, 0 ledger)
 * and hydrates strictly from authenticated Supabase APIs.
 */
export function buildInitialCustomerState() {
  const dates = getMytDates();

  const aiStaff: AiStaffItem[] = [
    { id: 'manager', name: 'AI Manager', role: 'Strategy & Planning', desc: 'Rancang strategi marketing, tema mingguan & jadual 14 topik.', active: true, version: 'v2.4', color: '#36E6B2' },
    { id: 'copywriter', name: 'AI Copywriter', role: 'Content & Caption', desc: 'Tulis caption, hook & CTA mengikut platform dan audiens.', active: true, version: 'v2.5', color: '#8B5CF6' },
    { id: 'designer', name: 'AI Designer', role: 'Visual & Creative', desc: 'Hasilkan poster master & crop safe-zone (1:1, 4:5, 9:16, 16:9).', active: true, version: 'v2.1', color: '#22D3EE' },
    { id: 'reviewer', name: 'AI Reviewer', role: 'Quality & Compliance', desc: 'Semak polisi platform, guardrails kewangan & fakta (sistem keselamatan kekal aktif semua pelan).', active: true, version: 'v2.3', color: '#36E6B2' },
    { id: 'analyst', name: 'AI Analyst', role: 'Data & Performance', desc: 'Analisis prestasi posting, engagement rate & masa terbaik.', active: true, version: 'v2.2', color: '#8B5CF6' },
    { id: 'strategist', name: 'AI Strategist', role: 'Optimization & Growth', desc: 'Cadangan eksperimen A/B & pelan pertumbuhan kempen.', active: true, version: 'v2.0', color: '#22D3EE' },
  ];

  return {
    dates,
    currentPlanId: 'starter' as PlanCode,
    subscriptionStatus: 'Memuatkan...',
    usage: { masterContentUsed: 0, masterImageUsed: 0, chatCreditsUsed: 0 },
    creditLedger: [] as CreditLedgerEntry[],
    autoPostingActive: false,
    platformToggles: { facebook: true, threads: true, instagram: true, tiktok: true, telegram: true } as Record<PlatformMeta['id'], boolean>,
    automationSettings: {
      enabled: true,
      morningTime: '09:00',
      eveningTime: '20:00',
      dailyMasterContent: 2,
      dailyMasterImages: 2,
      telegramApprovalAlerts: true,
      telegramDailyReport: true,
      selectedAccountIds: [] as string[],
    },
    activeBrandIndex: 0,
    brands: [createBlankBrandProfile()],
    aiStaff,
    socialAccounts: [] as SocialAccountItem[],
    contentItems: [] as ContentItem[],
    publishJobs: [] as PublishJobItem[],
    telegramMessages: [] as TelegramMessage[],
    paConfig: {
      name: 'AI Marketing PA',
      language: 'Bahasa Melayu (Santai Profesional)',
      personality: 'Proaktif & Ringkas',
      greeting: 'Selamat pagi Boss! 👋',
    },
    planCatalog: PLAN_CATALOG,
  };
}
