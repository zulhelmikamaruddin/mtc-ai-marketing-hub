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

export function buildInitialCustomerState() {
  const dates = getMytDates();
  const tomorrowDay = dates.todayDay < dates.daysInMonth ? dates.todayDay + 1 : 1;

  const brands: BrandProfileInput[] = [
    {
      id: 'brand-1',
      name: 'MTC Enterprise (DEMO)',
      niche: 'SaaS Automasi Pemasaran & Pendidikan Bisnes Digital',
      description:
        'Platform pusat kawalan pemasaran pintar berasaskan AI untuk membantu usahawan SME mengurus kandungan harian, visual jenama dan analitik secara konsisten.',
      website: 'https://mtchub.my',
      landingPage: 'https://mtchub.my/daftar',
      products: [
        {
          id: 'prod-1',
          name: 'MTC AI Marketing Hub (Business Plan)',
          description:
            'Sistem automasi pemasaran sosial lengkap dengan 6 staf AI maya, penjanaan visual selamat & laporan harian Telegram.',
          usp: 'Satu papan pemuka mengurus 5 platform sosial dengan kelulusan wajib di hujung jari.',
          price: 'RM99 / bulan',
          url: 'https://mtchub.my/business',
          promoOffer: 'Percuma 900 AI Chat Credits setiap kitaran langganan',
        },
      ],
      audience: 'Usahawan SME, Pemilik Bisnes Online & Eksekutif Muda (24-45 tahun)',
      primaryObjective: 'Lead Generation',
      painPoints: 'Kekurangan masa menulis kapsyen harian & sukar memantau prestasi semua akaun sosial.',
      interests: 'Automasi AI, Pemasaran Digital, Pengurusan Masa',
      targetLocation: 'Malaysia (Lembah Klang, Johor & Pulau Pinang)',
      contentPillars: ['Pendidikan Bisnes', 'Tips Produktiviti', 'Strategi Jualan', 'Automasi AI'],
      language: 'Bahasa Melayu',
      customLanguage: '',
      tone: 'Friendly',
      customTone: '',
      cta: 'Klik pautan untuk info lanjut & mula hari ini',
      primaryColor: '#36E6B2',
      secondaryColor: '#8B5CF6',
      visualStyle: 'Moden Dark Navy dengan kontras neon mint',
      exampleContent: '💡 3 Cara Jimat 3 Jam Sehari Urus Marketing Bisnes.',
      whatsappLink: 'https://wa.me/60123456789',
      telegramLink: 'https://t.me/MTC_Official_Channel',
      otherCtaLinks: 'https://mtchub.my/demo',
      prohibitedClaims: 'Tiada jaminan pulangan kewangan tetap atau keuntungan segera.',
      restrictedWords: 'Dijamin kaya, 100% untung pasti, skim cepat',
      topicsToAvoid: 'Politik kepartian & nasihat pelaburan peribadi tanpa lesen.',
      industryCompliance: 'Mematuhi garis panduan pengiklanan beretika Malaysia & polisi platform.',
      aiAdditionalInstructions: 'Sentiasa utamakan nilai pendidikan sebelum promosi produk.',
    },
    {
      id: 'brand-2',
      name: 'MTC Academy Pro (DEMO)',
      niche: 'Corporate AI Training & Digital Leadership',
      description: 'Akademi latihan korporat bagi penerapan aliran kerja AI beretika.',
      website: 'https://mtchub.my/academy',
      landingPage: 'https://mtchub.my/academy/register',
      products: [
        {
          id: 'prod-201',
          name: 'Corporate AI Marketing Bootcamp',
          description: 'Program intensif 2 hari melatih pasukan pemasaran korporat.',
          usp: 'Silabus praktikal dengan pematuhan keselamatan data korporat.',
          price: 'RM1,200 / peserta',
          url: 'https://mtchub.my/academy/bootcamp',
          promoOffer: 'Beli 3 tempat percuma 1 tempat pasukan',
        },
      ],
      audience: 'Digital Marketers & Startup Founders',
      primaryObjective: 'Brand Awareness',
      painPoints: 'Pasukan pemasaran tidak konsisten menggunakan AI.',
      interests: 'AI Productivity, Leadership',
      targetLocation: 'Kuala Lumpur & Singapura',
      contentPillars: ['AI Leadership', 'Case Studies', 'Workflow SOP'],
      language: 'English',
      customLanguage: '',
      tone: 'Professional',
      customTone: '',
      cta: 'Join our weekly educational workshop',
      primaryColor: '#06B6D4',
      secondaryColor: '#8B5CF6',
      visualStyle: 'Clean Executive Dark Glassmorphism',
      exampleContent: 'Build a repeatable content engine with human-in-the-loop governance.',
      whatsappLink: 'https://wa.me/60123456789',
      telegramLink: 'https://t.me/MTC_Official_Channel',
      otherCtaLinks: 'https://mtchub.my/academy',
      prohibitedClaims: 'Tiada',
      restrictedWords: 'Guaranteed ROI',
      topicsToAvoid: 'Unverified financial forecasts',
      industryCompliance: 'Education-first policy; no financial advice claims.',
      aiAdditionalInstructions: 'Maintain concise executive clarity.',
    },
  ];

  const aiStaff: AiStaffItem[] = [
    { id: 'manager', name: 'AI Manager', role: 'Strategy & Planning', desc: 'Rancang strategi marketing, tema mingguan & jadual 14 topik.', active: true, version: 'v2.4', color: '#36E6B2' },
    { id: 'copywriter', name: 'AI Copywriter', role: 'Content & Caption', desc: 'Tulis caption, hook & CTA mengikut platform dan audiens.', active: true, version: 'v2.5', color: '#8B5CF6' },
    { id: 'designer', name: 'AI Designer', role: 'Visual & Creative', desc: 'Hasilkan poster master & crop safe-zone (1:1, 4:5, 9:16, 16:9).', active: true, version: 'v2.1', color: '#22D3EE' },
    { id: 'reviewer', name: 'AI Reviewer', role: 'Quality & Compliance', desc: 'Semak polisi platform, guardrails kewangan & fakta (sistem keselamatan kekal aktif semua pelan).', active: true, version: 'v2.3', color: '#36E6B2' },
    { id: 'analyst', name: 'AI Analyst', role: 'Data & Performance', desc: 'Analisis prestasi posting, engagement rate & masa terbaik.', active: true, version: 'v2.2', color: '#8B5CF6' },
    { id: 'strategist', name: 'AI Strategist', role: 'Optimization & Growth', desc: 'Cadangan eksperimen A/B & pelan pertumbuhan kempen.', active: true, version: 'v2.0', color: '#22D3EE' },
  ];

  const socialAccounts: SocialAccountItem[] = [
    { id: 'acc-1', platform: 'facebook', handle: 'MTC Enterprise Official', type: 'Facebook Page', owner: 'Workspace Owner', status: 'Connected', enabled: true, expiryDays: 87 },
    { id: 'acc-2', platform: 'facebook', handle: 'MTC Komuniti Malaysia', type: 'Facebook Page', owner: 'Pemilik Akaun (OAuth Sah)', status: 'Connected', enabled: true, expiryDays: 82 },
    { id: 'acc-3', platform: 'threads', handle: '@mtc_enterprise', type: 'Threads Profile', owner: 'Workspace Owner', status: 'Connected', enabled: true, expiryDays: 90 },
    { id: 'acc-4', platform: 'threads', handle: '@mtc_insights', type: 'Threads Profile', owner: 'Pemilik Akaun (OAuth Sah)', status: 'Expiring Soon', enabled: true, expiryDays: 5 },
    { id: 'acc-5', platform: 'instagram', handle: '@mtc.enterprise.my', type: 'Instagram Professional', owner: 'Workspace Owner', status: 'Connected', enabled: true, expiryDays: 82 },
    { id: 'acc-6', platform: 'instagram', handle: '@mtc.academy', type: 'Instagram Professional', owner: 'Pemilik Akaun (OAuth Sah)', status: 'Connected', enabled: true, expiryDays: 79 },
    { id: 'acc-7', platform: 'tiktok', handle: '@mtc_official_my', type: 'TikTok Business', owner: 'Workspace Owner', status: 'Reconnect Required', enabled: false, expiryDays: 0 },
    { id: 'acc-8', platform: 'telegram', handle: '@MTC_Official_Channel', type: 'Telegram Channel (Awam)', owner: 'Workspace Owner', status: 'Connected', enabled: true, expiryDays: 90 },
  ];

  const contentItems: ContentItem[] = [
    {
      id: 'cnt-101',
      slotLabel: 'Pagi (09:00)',
      time: '09:00',
      date: dates.todayDay,
      topic: 'Tip produktiviti untuk bisnes',
      title: '5 Cara Urus Masa Bisnes Dengan AI',
      subtitle: 'Automasi aliran kerja harian tanpa penat',
      visualTheme: 'productivity',
      status: 'approved',
      publishState: 'Published',
      platforms: ['facebook', 'threads', 'instagram', 'telegram'],
      accountIds: ['acc-1', 'acc-3', 'acc-5', 'acc-8'],
      staff: 'AI Copywriter & Designer',
      captions: {
        facebook: '💡 5 Cara Urus Masa Bisnes Dengan Bantuan AI!\n\n1. Rancang 7 hari content sekali gus\n2. Gunakan template visual konsisten\n3. Semak data prestasi setiap malam',
        threads: 'Usahawan bijak bukan kerja paling penat, tapi guna sistem paling pintar 🚀',
        instagram: 'Kerja keras itu bagus, kerja pintar lagi luar biasa ✨ #TipsBisnes #MTCHub',
        tiktok: 'POV: Bila AI siapkan jadual marketing anda sebelum jam 7 pagi! 🔥',
        telegram: '📢 *Tip Pagi*: Selesaikan tugasan berimpak tinggi sebelum jam 11 pagi.',
      },
    },
    {
      id: 'cnt-102',
      slotLabel: 'Malam (20:00)',
      time: '20:00',
      date: dates.todayDay,
      topic: '3 tip tingkatkan jualan online',
      title: '3 Tip Tingkatkan Jualan Online',
      subtitle: 'Strategi konsisten tarik pelanggan berkualiti',
      visualTheme: 'sales',
      status: 'pending',
      publishState: 'Scheduled',
      platforms: ['facebook', 'threads', 'instagram', 'tiktok', 'telegram'],
      accountIds: ['acc-1', 'acc-2', 'acc-3', 'acc-5', 'acc-8'],
      staff: 'AI Designer & Copywriter',
      captions: {
        facebook: '🚀 3 Tip Tingkatkan Jualan Online!\n\n1. Kenali target pelanggan anda.\n2. Gunakan content yang menarik & memberi nilai.\n3. Konsisten setiap hari dan ukur hasilnya.',
        threads: '3 Tip Tingkatkan Jualan Online:\n1. Kenali target pelanggan.\n2. Content menarik.\n3. Konsisten & ukur hasil.',
        instagram: 'Nak tingkatkan jualan online secara konsisten? 📈 #JualanOnline #MarketingMalaysia',
        tiktok: '3 rahsia content konsisten yang buat pelanggan percaya jenama anda! 👀✨',
        telegram: '🌙 *Perkongsian Malam*: 3 Tip Tingkatkan Jualan Online.',
      },
    },
    {
      id: 'cnt-103',
      slotLabel: 'Esok Pagi (09:00)',
      time: '09:00',
      date: tomorrowDay,
      topic: 'Pengurusan risiko & disiplin',
      title: 'Konsistensi Mengalahkan Viral Sekali',
      subtitle: 'Bina kredibiliti jenama jangka panjang',
      visualTheme: 'strategy',
      status: 'pending',
      publishState: 'Scheduled',
      platforms: ['facebook', 'threads', 'instagram', 'telegram'],
      accountIds: ['acc-1', 'acc-3', 'acc-5', 'acc-8'],
      staff: 'AI Strategist',
      captions: {
        facebook: '📊 Konsistensi Membina Kepercayaan Jangka Panjang.',
        threads: 'Viral sekali = nasib. Konsisten setiap hari = sistem 💡',
        instagram: 'Kunci pertumbuhan organik adalah disiplin setiap hari 🎯 #BrandingMalaysia',
        tiktok: 'Ini beza akaun yang bertahan lama vs hangat-hangat tahi ayam 📌',
        telegram: '📌 *Nota Strategi*: Kekalkan minimum 2 perkongsian berkualiti sehari.',
      },
    },
  ];

  const publishJobs: PublishJobItem[] = [
    { id: 'job-901', idempotencyKey: 'idem_cnt101_fb_0900', contentTitle: '5 Cara Urus Masa Bisnes Dengan AI', platform: 'facebook', accountHandle: 'MTC Enterprise Official', scheduledTime: '09:00 MYT', status: 'Published', providerId: 'demo_fb_8829104', errorMsg: null },
    { id: 'job-902', idempotencyKey: 'idem_cnt101_th_0900', contentTitle: '5 Cara Urus Masa Bisnes Dengan AI', platform: 'threads', accountHandle: '@mtc_enterprise', scheduledTime: '09:00 MYT', status: 'Published', providerId: 'demo_th_99841204', errorMsg: null },
    { id: 'job-903', idempotencyKey: 'idem_cnt101_tt_0900', contentTitle: '5 Cara Urus Masa Bisnes Dengan AI', platform: 'tiktok', accountHandle: '@mtc_official_my', scheduledTime: '09:00 MYT', status: 'Failed', providerId: null, errorMsg: 'OAuth Token Expired (401) — Sila Reconnect atau Retry' },
    { id: 'job-904', idempotencyKey: 'idem_cnt102_ig_2000', contentTitle: '3 Tip Tingkatkan Jualan Online', platform: 'instagram', accountHandle: '@mtc.enterprise.my', scheduledTime: '20:00 MYT', status: 'Scheduled', providerId: null, errorMsg: null },
    { id: 'job-905', idempotencyKey: 'idem_cnt102_tg_2000', contentTitle: '3 Tip Tingkatkan Jualan Online', platform: 'telegram', accountHandle: '@MTC_Official_Channel', scheduledTime: '20:00 MYT', status: 'Scheduled', providerId: null, errorMsg: null },
  ];

  const telegramMessages: TelegramMessage[] = [
    { id: 'tg-1', sender: 'bot', type: 'briefing', time: '07:00', text: `Selamat pagi Boss! 👋\nIni perancangan content hari ini (${dates.todayFormatted}):`, actioned: false },
    { id: 'tg-2', sender: 'user', type: 'text', time: '11:15', text: 'Macam mana performance semalam?' },
    { id: 'tg-3', sender: 'bot', type: 'text', time: '11:16', text: 'Berikut prestasi semalam (DEMO):\n• Views: 9,050\n• Engagement: 428\n• New Followers: +35', creditTag: '1 AI Chat Credit digunakan' },
  ];

  const creditLedger: CreditLedgerEntry[] = [
    { id: 'led-1', time: 'Hari Ini, 11:16', action: 'Telegram PA: Pertanyaan prestasi semalam', delta: -1, balance: 650, type: 'debit' },
    { id: 'led-2', time: 'Hari Ini, 09:01', action: 'Perintah /today & Notifikasi Hasil Terbit Pagi', delta: 0, balance: 651, type: 'free' },
    { id: 'led-3', time: 'Hari Ini, 07:00', action: 'Morning Briefing & Kelulusan Pantas', delta: 0, balance: 651, type: 'free' },
  ];

  return {
    dates,
    currentPlanId: 'business' as PlanCode,
    subscriptionStatus: 'Paid / Active',
    usage: { masterContentUsed: 45, masterImageUsed: 45, chatCreditsUsed: 250 },
    creditLedger,
    autoPostingActive: true,
    platformToggles: { facebook: true, threads: true, instagram: true, tiktok: true, telegram: true } as Record<PlatformMeta['id'], boolean>,
    automationSettings: {
      enabled: true,
      morningTime: '09:00',
      eveningTime: '20:00',
      dailyMasterContent: 2,
      dailyMasterImages: 2,
      telegramApprovalAlerts: true,
      telegramDailyReport: true,
      selectedAccountIds: ['acc-1', 'acc-3', 'acc-5', 'acc-8'],
    },
    activeBrandIndex: 0,
    brands,
    aiStaff,
    socialAccounts,
    contentItems,
    publishJobs,
    telegramMessages,
    paConfig: {
      name: 'AI Marketing PA',
      language: 'Bahasa Melayu (Santai Profesional)',
      personality: 'Proaktif & Ringkas',
      greeting: 'Selamat pagi Boss! 👋',
    },
    planCatalog: PLAN_CATALOG,
  };
}
