import { PLAN_CATALOG, type PlanCode } from '@/lib/entitlements/plans';

export interface AdminCustomer {
  id: string;
  name: string;
  email: string;
  registeredDate: string;
  planId: PlanCode;
  status: 'Aktif' | 'Trial' | 'Expired' | 'Suspended';
  subStartDate: string;
  subExpiryDate: string;
  connectedSocials: number;
  workspacesCount: number;
  contentUsed: number;
  imageUsed: number;
  creditsBalance: number;
  history: {
    id: string;
    time: string;
    actor: string;
    type: string;
    title: string;
    reason: string;
  }[];
}

export interface AdminWorkspace {
  id: string;
  name: string;
  ownerName: string;
  customerId: string;
  industry: string;
  planId: PlanCode;
  brandScope: string;
  lifecycleStatus: 'Aktif' | 'Digantung';
  automationStatus: 'Aktif' | 'Dijeda' | 'Isu';
  dailyGenEnabled: boolean;
  morningSchedule: string;
  eveningSchedule: string;
  failedTasksCount: number;
  lastFailedTaskLabel: string | null;
  brandCompletionPct: number;
  resources: {
    contentUsed: number;
    imageUsed: number;
    socialsConnected: number;
    publishedPosts: number;
    pendingApprovals: number;
    failedPublications: number;
  };
  logs: { id: string; time: string; type: string; title: string; detail: string }[];
}

export function buildInitialAdminData() {
  const customers: AdminCustomer[] = [
    {
      id: 'CUST-1001',
      name: 'Demo Owner 01',
      email: 'owner01@demo.mtchub.local',
      registeredDate: '2026-08-12',
      planId: 'business',
      status: 'Aktif',
      subStartDate: '2026-11-15',
      subExpiryDate: '2026-12-15',
      connectedSocials: 8,
      workspacesCount: 1,
      contentUsed: 45,
      imageUsed: 45,
      creditsBalance: 650,
      history: [
        { id: 'act-1', time: '15 Nov 2026, 09:00 MYT', actor: 'Sistem Bil', type: 'Langganan', title: 'Pembaharuan Business Plan (RM99)', reason: 'Kitaran bulanan staging.' },
      ],
    },
    {
      id: 'CUST-1002',
      name: 'Demo Agency 02',
      email: 'agency02@demo.mtchub.local',
      registeredDate: '2026-07-04',
      planId: 'agency',
      status: 'Aktif',
      subStartDate: '2026-11-20',
      subExpiryDate: '2026-12-20',
      connectedSocials: 28,
      workspacesCount: 4,
      contentUsed: 312,
      imageUsed: 298,
      creditsBalance: 2140,
      history: [
        { id: 'act-201', time: '20 Nov 2026, 10:15 MYT', actor: 'Super Admin', type: 'Pelan', title: 'Upgrade ke Agency Plan (RM299)', reason: 'Penambahan multi-brand agensi.' },
      ],
    },
    {
      id: 'CUST-1003',
      name: 'Demo Cafe 03',
      email: 'cafe03@demo.mtchub.local',
      registeredDate: '2026-11-24',
      planId: 'business',
      status: 'Trial',
      subStartDate: '2026-11-24',
      subExpiryDate: '2026-12-08',
      connectedSocials: 4,
      workspacesCount: 1,
      contentUsed: 18,
      imageUsed: 16,
      creditsBalance: 240,
      history: [
        { id: 'act-301', time: '24 Nov 2026, 11:30 MYT', actor: 'Sistem Onboarding', type: 'Langganan', title: 'Trial 14 Hari (Business)', reason: 'Pendaftaran baharu.' },
      ],
    },
    {
      id: 'CUST-1004',
      name: 'Demo Property 04',
      email: 'prop04@demo.mtchub.local',
      registeredDate: '2026-06-19',
      planId: 'starter',
      status: 'Aktif',
      subStartDate: '2026-11-10',
      subExpiryDate: '2026-12-10',
      connectedSocials: 3,
      workspacesCount: 1,
      contentUsed: 52,
      imageUsed: 49,
      creditsBalance: 85,
      history: [
        { id: 'act-401', time: '10 Nov 2026, 08:45 MYT', actor: 'Sistem Bil', type: 'Langganan', title: 'Pembaharuan Starter Plan (RM49)', reason: 'Langganan bulanan berjaya.' },
      ],
    },
    {
      id: 'CUST-1005',
      name: 'Demo Auto 05',
      email: 'auto05@demo.mtchub.local',
      registeredDate: '2026-09-01',
      planId: 'starter',
      status: 'Expired',
      subStartDate: '2026-10-25',
      subExpiryDate: '2026-11-25',
      connectedSocials: 2,
      workspacesCount: 1,
      contentUsed: 60,
      imageUsed: 58,
      creditsBalance: 12,
      history: [
        { id: 'act-501', time: '25 Nov 2026, 23:59 MYT', actor: 'Sistem Bil', type: 'Status', title: 'Langganan Tamat Tempoh (Expired)', reason: 'Tiada pembaharuan automatik.' },
      ],
    },
    {
      id: 'CUST-1006',
      name: 'Demo Edu 06',
      email: 'edu06@demo.mtchub.local',
      registeredDate: '2026-08-30',
      planId: 'business',
      status: 'Suspended',
      subStartDate: '2026-11-05',
      subExpiryDate: '2026-12-05',
      connectedSocials: 6,
      workspacesCount: 1,
      contentUsed: 34,
      imageUsed: 30,
      creditsBalance: 410,
      history: [
        { id: 'act-601', time: '28 Nov 2026, 16:05 MYT', actor: 'Super Admin', type: 'Gantung', title: 'Akaun Digantung (Suspended)', reason: 'Pelanggaran polisi kandungan kewangan.' },
      ],
    },
    {
      id: 'CUST-1008',
      name: 'Demo Spark 08',
      email: 'spark08@demo.mtchub.local',
      registeredDate: '2026-05-14',
      planId: 'agency',
      status: 'Aktif',
      subStartDate: '2026-11-18',
      subExpiryDate: '2026-12-18',
      connectedSocials: 41,
      workspacesCount: 6,
      contentUsed: 420,
      imageUsed: 395,
      creditsBalance: 2680,
      history: [
        { id: 'act-801', time: '18 Nov 2026, 09:00 MYT', actor: 'Sistem Bil', type: 'Langganan', title: 'Pembaharuan Agency Plan (RM299)', reason: 'Kitaran bulanan aktif.' },
      ],
    },
  ];

  const workspaces: AdminWorkspace[] = [
    {
      id: 'WS-9001',
      name: 'Demo Enterprise Hub',
      ownerName: 'Demo Owner 01',
      customerId: 'CUST-1001',
      industry: 'SaaS & Pendidikan Digital',
      planId: 'business',
      brandScope: 'Single-Brand Workspace',
      lifecycleStatus: 'Aktif',
      automationStatus: 'Aktif',
      dailyGenEnabled: true,
      morningSchedule: '09:00 MYT',
      eveningSchedule: '20:00 MYT',
      failedTasksCount: 0,
      lastFailedTaskLabel: null,
      brandCompletionPct: 100,
      resources: { contentUsed: 45, imageUsed: 45, socialsConnected: 8, publishedPosts: 138, pendingApprovals: 2, failedPublications: 0 },
      logs: [{ id: 'wl-1', time: 'Hari Ini, 20:01 MYT', type: 'Penerbitan', title: 'Slot Malam Diterbitkan (DEMO)', detail: 'Diluluskan pemilik workspace.' }],
    },
    {
      id: 'WS-9002',
      name: 'Demo Beauty HQ',
      ownerName: 'Demo Agency 02',
      customerId: 'CUST-1002',
      industry: 'Kosmetik & Penjagaan Kulit',
      planId: 'agency',
      brandScope: 'Multi-Brand (Jenama 1/4)',
      lifecycleStatus: 'Aktif',
      automationStatus: 'Aktif',
      dailyGenEnabled: true,
      morningSchedule: '08:30 MYT',
      eveningSchedule: '20:30 MYT',
      failedTasksCount: 0,
      lastFailedTaskLabel: null,
      brandCompletionPct: 100,
      resources: { contentUsed: 184, imageUsed: 176, socialsConnected: 16, publishedPosts: 512, pendingApprovals: 4, failedPublications: 1 },
      logs: [{ id: 'wl-2', time: 'Hari Ini, 08:31 MYT', type: 'Penerbitan', title: 'Slot Pagi Diterbitkan (DEMO)', detail: 'Resize 4:5 & 9:16 tanpa caj kredit imej tambahan.' }],
    },
    {
      id: 'WS-9003',
      name: 'Demo Botanical Men',
      ownerName: 'Demo Agency 02',
      customerId: 'CUST-1002',
      industry: 'Penjagaan Diri Lelaki',
      planId: 'agency',
      brandScope: 'Multi-Brand (Jenama 2/4)',
      lifecycleStatus: 'Aktif',
      automationStatus: 'Isu',
      dailyGenEnabled: true,
      morningSchedule: '09:00 MYT',
      eveningSchedule: '21:00 MYT',
      failedTasksCount: 2,
      lastFailedTaskLabel: 'Batch Kapsyen (Timeout • Idempotency Key: TASK-9003-AM)',
      brandCompletionPct: 80,
      resources: { contentUsed: 128, imageUsed: 122, socialsConnected: 12, publishedPosts: 290, pendingApprovals: 3, failedPublications: 2 },
      logs: [{ id: 'wl-3', time: 'Hari Ini, 07:02 MYT', type: 'Ralat', title: 'Kegagalan Tugasan (TASK-9003-AM)', detail: 'Sedia untuk retry selamat dengan kunci idempotensi.' }],
    },
    {
      id: 'WS-9004',
      name: 'Demo Kopi Roastery',
      ownerName: 'Demo Cafe 03',
      customerId: 'CUST-1003',
      industry: 'F&B & Kafe Kopi',
      planId: 'business',
      brandScope: 'Single-Brand Workspace',
      lifecycleStatus: 'Aktif',
      automationStatus: 'Aktif',
      dailyGenEnabled: true,
      morningSchedule: '08:00 MYT',
      eveningSchedule: '19:30 MYT',
      failedTasksCount: 0,
      lastFailedTaskLabel: null,
      brandCompletionPct: 60,
      resources: { contentUsed: 18, imageUsed: 16, socialsConnected: 4, publishedPosts: 28, pendingApprovals: 2, failedPublications: 0 },
      logs: [{ id: 'wl-4', time: 'Hari Ini, 19:30 MYT', type: 'Penerbitan', title: 'Slot Malam Diterbitkan (DEMO)', detail: 'Kelulusan pemilik direkodkan.' }],
    },
    {
      id: 'WS-9005',
      name: 'Demo Property Hub',
      ownerName: 'Demo Property 04',
      customerId: 'CUST-1004',
      industry: 'Hartanah',
      planId: 'starter',
      brandScope: 'Single-Brand Workspace',
      lifecycleStatus: 'Aktif',
      automationStatus: 'Dijeda',
      dailyGenEnabled: false,
      morningSchedule: '09:00 MYT',
      eveningSchedule: '20:00 MYT',
      failedTasksCount: 0,
      lastFailedTaskLabel: null,
      brandCompletionPct: 100,
      resources: { contentUsed: 52, imageUsed: 49, socialsConnected: 3, publishedPosts: 144, pendingApprovals: 1, failedPublications: 0 },
      logs: [{ id: 'wl-5', time: '30 Nov 2026, 10:12 MYT', type: 'Automasi', title: 'Automasi Workspace Dijeda', detail: 'Workspace kekal aktif; penjanaan baharu dijeda.' }],
    },
    {
      id: 'WS-9006',
      name: 'Demo Capital Edu',
      ownerName: 'Demo Edu 06',
      customerId: 'CUST-1006',
      industry: 'Pendidikan Kewangan',
      planId: 'business',
      brandScope: 'Single-Brand Workspace',
      lifecycleStatus: 'Digantung',
      automationStatus: 'Dijeda',
      dailyGenEnabled: false,
      morningSchedule: '09:00 MYT',
      eveningSchedule: '20:00 MYT',
      failedTasksCount: 1,
      lastFailedTaskLabel: 'Sekatan Pematuhan Kewangan (Tuntutan pulangan tetap)',
      brandCompletionPct: 40,
      resources: { contentUsed: 34, imageUsed: 30, socialsConnected: 6, publishedPosts: 82, pendingApprovals: 5, failedPublications: 3 },
      logs: [{ id: 'wl-6', time: '28 Nov 2026, 16:05 MYT', type: 'Gantung', title: 'Workspace Digantung oleh Super Admin', detail: 'Penjanaan & penerbitan dihentikan.' }],
    },
    {
      id: 'WS-9007',
      name: 'Demo Spark Digital HQ',
      ownerName: 'Demo Spark 08',
      customerId: 'CUST-1008',
      industry: 'Agensi Pemasaran',
      planId: 'agency',
      brandScope: 'Multi-Brand (Jenama 1/6)',
      lifecycleStatus: 'Aktif',
      automationStatus: 'Aktif',
      dailyGenEnabled: true,
      morningSchedule: '09:00 MYT',
      eveningSchedule: '20:00 MYT',
      failedTasksCount: 0,
      lastFailedTaskLabel: null,
      brandCompletionPct: 100,
      resources: { contentUsed: 420, imageUsed: 395, socialsConnected: 41, publishedPosts: 1180, pendingApprovals: 6, failedPublications: 0 },
      logs: [{ id: 'wl-7', time: 'Hari Ini, 20:00 MYT', type: 'Penerbitan', title: 'Penerbitan Serentak Selesai (DEMO)', detail: 'Disiarkan selepas kelulusan pemilik.' }],
    },
  ];

  return {
    customers,
    workspaces,
    plans: Object.values(PLAN_CATALOG),
    telegramBots: [
      { id: 'BOT-01', username: '@MTCAIMarketingPABot', status: 'Aktif' as 'Aktif' | 'Dijeda', assigned: 84, capacity: 100, queueDepth: 6, deliveryRate: '99.4%' },
      { id: 'BOT-02', username: '@MTCAIMarketingPA2Bot', status: 'Aktif' as 'Aktif' | 'Dijeda', assigned: 42, capacity: 100, queueDepth: 1, deliveryRate: '99.8%' },
    ],
    socialApis: [
      { id: 'fb', name: 'Facebook Page API', status: 'Staging Mock', accounts: 142, expiring: 3, rateLimit: 'N/A (Fasa 3)' },
      { id: 'th', name: 'Threads Publishing API', status: 'Staging Mock', accounts: 118, expiring: 2, rateLimit: 'N/A (Fasa 3)' },
      { id: 'ig', name: 'Instagram Professional API', status: 'Staging Mock', accounts: 136, expiring: 4, rateLimit: 'N/A (Fasa 3)' },
      { id: 'tt', name: 'TikTok Business API', status: 'Menunggu Semakan', accounts: 64, expiring: 9, rateLimit: 'N/A (Fasa 3+)' },
      { id: 'tg', name: 'Telegram Bot Channel API', status: 'Staging Mock', accounts: 89, expiring: 0, rateLimit: 'N/A (Fasa 3)' },
    ],
    systemQueues: [
      { id: 'q-sched', name: 'Scheduler & Cron Lease (Railway Fasa 3)', pending: 0, processing: 0, success: 0, failed: 0 },
      { id: 'q-text', name: 'Penjanaan Master Content', pending: 0, processing: 0, success: 0, failed: 0 },
      { id: 'q-img', name: 'Penjanaan Master Image + Resize', pending: 0, processing: 0, success: 0, failed: 0 },
      { id: 'q-pub', name: 'Publishing Queue (Idempotent)', pending: 0, processing: 0, success: 0, failed: 0 },
    ],
    aiRoles: [
      { id: 'manager', name: 'AI Manager', model: 'gemini-2.5-pro', version: 'v2.4.1', enabled: true, locked: false, prompt: 'Rancang 14 topik mingguan mengikut objektif & tonggak jenama.' },
      { id: 'copywriter', name: 'AI Copywriter', model: 'gemini-2.5-flash', version: 'v2.5.0', enabled: true, locked: false, prompt: 'Tulis kapsyen khusus platform dengan CTA dan nada suara jenama.' },
      { id: 'designer', name: 'AI Designer', model: 'imagen-3.0-generate', version: 'v2.1.3', enabled: true, locked: false, prompt: 'Hasilkan 1 Master Image; resize deterministik 0 kredit tambahan.' },
      { id: 'reviewer', name: 'AI Reviewer', model: 'gemini-2.5-flash', version: 'v2.3.8', enabled: true, locked: true, prompt: 'Semak pematuhan polisi & larangan tuntutan kewangan (dikunci aktif).' },
      { id: 'analyst', name: 'AI Analyst', model: 'gemini-2.5-flash', version: 'v2.2.0', enabled: true, locked: false, prompt: 'Analisis metrik sebenar; bezakan N/A daripada sifar.' },
      { id: 'strategist', name: 'AI Strategist', model: 'gemini-2.5-pro', version: 'v2.0.4', enabled: true, locked: false, prompt: 'Cadangkan eksperimen A/B berdasarkan prestasi mingguan.' },
    ],
    transactions: [
      { id: 'INV-9401', custId: 'CUST-1002', custName: 'Demo Agency 02', plan: 'Agency RM299', amount: 299, status: 'Berjaya' as const, date: '01 Dis 2026' },
      { id: 'INV-9400', custId: 'CUST-1001', custName: 'Demo Owner 01', plan: 'Business RM99', amount: 99, status: 'Berjaya' as const, date: '30 Nov 2026' },
      { id: 'INV-9399', custId: 'CUST-1004', custName: 'Demo Property 04', plan: 'Starter RM49', amount: 49, status: 'Berjaya' as const, date: '29 Nov 2026' },
    ],
    tickets: [
      { id: 'TKT-304', custName: 'Demo Agency 02', subject: 'Pertanyaan had destinasi Agency', priority: 'Tinggi', status: 'Terbuka', reply: '' },
    ],
    announcements: [
      { id: 'ANN-12', title: 'Fasa 1 Staging Dilancarkan (Tiada Penerbitan Langsung)', target: 'Semua Pelan', date: '01 Dis 2026' },
    ],
    globalAuditLogs: [
      { id: 'AUD-01', time: '01 Dis 2026, 22:25 MYT', actor: 'Super Admin', action: 'Pengesahan keputusan pelan Starter (AI Manager + AI Copywriter) & Railway untuk Fasa 3+', reason: 'Keputusan rasmi Pemilik Projek' },
    ],
  };
}
