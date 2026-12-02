import { PLAN_CATALOG, type PlanCode } from '@/lib/entitlements/plans';

export interface AdminCustomer {
  id: string;
  customerCode: string;
  subscriptionId?: string;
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
  workspaceCode: string;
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

export interface AdminTelegramBot {
  id: string;
  username: string;
  status: 'Aktif' | 'Dijeda';
  assigned: number;
  capacity: number;
  queueDepth: number;
  deliveryRate: string;
}

export interface AdminSocialApiStat {
  id: string;
  name: string;
  status: string;
  accounts: number;
  expiring: number;
  rateLimit: string;
}

export interface AdminAiRole {
  id: string;
  name: string;
  model: string;
  version: string;
  enabled: boolean;
  locked: boolean;
  prompt: string;
}

export interface AdminAuditEntry {
  id: string;
  time: string;
  actor: string;
  action: string;
  reason: string;
}

/**
 * Phase 6.1: ZERO prototype / fake admin data.
 * Starts completely empty and hydrates strictly from authenticated /api/admin/* endpoints.
 */
export function buildInitialAdminData() {
  return {
    customers: [] as AdminCustomer[],
    workspaces: [] as AdminWorkspace[],
    plans: Object.values(PLAN_CATALOG),
    telegramBots: [] as AdminTelegramBot[],
    socialApis: [] as AdminSocialApiStat[],
    systemQueues: [] as { id: string; name: string; pending: number; processing: number; success: number; failed: number }[],
    aiRoles: [] as AdminAiRole[],
    transactions: [] as { id: string; custId: string; custName: string; plan: string; amount: number; status: 'Berjaya'; date: string }[],
    tickets: [] as { id: string; custName: string; subject: string; priority: string; status: string; reply: string }[],
    announcements: [] as { id: string; title: string; target: string; date: string }[],
    globalAuditLogs: [] as AdminAuditEntry[],
  };
}
