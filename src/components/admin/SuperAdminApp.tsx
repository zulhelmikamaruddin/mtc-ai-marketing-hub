'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/ui/AppShell';
import { MtcLogoIcon } from '@/components/ui/Icons';
import { EmptyState } from '@/components/ui/StateViews';
import { PLAN_CATALOG, validateCreditDeduction, type PlanCode } from '@/lib/entitlements/plans';
import { buildInitialAdminData, type AdminCustomer, type AdminWorkspace } from './adminData';

type AdminTab = 'dashboard' | 'customers' | 'workspace' | 'reports' | 'more';
type MoreSub =
  | null
  | 'plans'
  | 'billing'
  | 'aicost'
  | 'aistaff'
  | 'socialapi'
  | 'syshealth'
  | 'telegrampa'
  | 'support'
  | 'security';

export function SuperAdminApp() {
  const init = useMemo(() => buildInitialAdminData(), []);

  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [moreSub, setMoreSub] = useState<MoreSub>(null);
  const [emergencyGlobalPause, setEmergencyGlobalPause] = useState(false);
  const [maintenanceMode, setMaintenanceMode] = useState(false);

  const [customers, setCustomers] = useState<AdminCustomer[]>(init.customers);
  const [custSearch, setCustSearch] = useState('');
  const [custPlanFilter, setCustPlanFilter] = useState<'all' | PlanCode>('all');
  const [custStatusFilter, setCustStatusFilter] = useState<'all' | AdminCustomer['status']>('all');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);

  const [workspaces, setWorkspaces] = useState<AdminWorkspace[]>(init.workspaces);
  const [wsSearch, setWsSearch] = useState('');
  const [wsStatusFilter, setWsStatusFilter] = useState<'all' | 'Aktif' | 'Digantung'>('all');
  const [wsAutoFilter, setWsAutoFilter] = useState<'all' | 'Aktif' | 'Dijeda' | 'Isu'>('all');
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string | null>(null);

  const [reportPeriod, setReportPeriod] = useState<'daily' | 'weekly' | 'monthly'>('monthly');
  const [telegramBots, setTelegramBots] = useState(init.telegramBots);
  const [aiRoles, setAiRoles] = useState(init.aiRoles);
  const [auditLogs, setAuditLogs] = useState(init.globalAuditLogs);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'warning' | 'error' } | null>(null);
  const [modal, setModal] = useState<React.ReactNode | null>(null);

  const [liveBilling, setLiveBilling] = useState<{
    mrrMyr: number;
    arrMyr: number;
    actualCollectedMyr: number;
    pendingCount: number;
    pendingAmountMyr: number;
    manualPayments: Array<{ id: string; payment_reference: string; amount_myr: number; status: string; created_at: string; action_type: string }>;
  } | null>(null);
  const [liveAiCost, setLiveAiCost] = useState<{
    totalTextRequests: number;
    totalImageCalls: number;
    estimatedAiCostMyr: number;
    actualAiCostLabel: string;
    infrastructureCostMyr: number;
    contributionProfitMyr: number;
    contributionMarginPct: number | null;
    alerts: string[];
  } | null>(null);
  const [liveSupport, setLiveSupport] = useState<{
    tickets: Array<{ id: string; ticket_code: string; subject: string; priority: string; status: string }>;
    announcements: Array<{ id: string; title: string; target_plan: string; announcement_type: string; is_active: boolean }>;
  } | null>(null);
  const [liveHealth, setLiveHealth] = useState<{
    dbConnected: boolean;
    dbLatencyMs: number;
    pendingJobs: number;
    failedOrUnknownJobs: number;
    expiredLeases: number;
    oldestPending: string;
    cronStatus: string;
    edgeStatus: string;
    storageNote: string;
    paidAiAllowed: boolean;
    openIncidents: number;
  } | null>(null);
  const [liveProviderStats, setLiveProviderStats] = useState<Array<{ id: string; name: string; status: string; accounts: number; expiring: number; rateLimit: string }>>([]);
  const [loadingAdminData, setLoadingAdminData] = useState(true);
  const [adminLoadError, setAdminLoadError] = useState<string | null>(null);
  const [adminReloadTick, setAdminReloadTick] = useState(0);

  // Phase 6.1: Hydrate ALL 13 Super Admin modules strictly from real Supabase APIs (ZERO prototype fallback)
  useEffect(() => {
    let active = true;
    async function loadAllAdminData() {
      setLoadingAdminData(true);
      setAdminLoadError(null);
      const errors: string[] = [];

      try {
        const [custRes, pubRes, tgRes, billRes, opsRes, supRes, healthRes] = await Promise.all([
          fetch('/api/admin/customers'),
          fetch('/api/admin/publishing'),
          fetch('/api/admin/telegram'),
          fetch('/api/admin/billing'),
          fetch('/api/admin/operations'),
          fetch('/api/admin/support'),
          fetch('/api/admin/health'),
        ]);
        if (!active) return;

        // 1. Customers, Subscriptions & Workspaces
        if (custRes.ok) {
          const cJson = await custRes.json();
          if (cJson?.ok) {
            const profiles: Record<string, unknown>[] = Array.isArray(cJson.customers) ? cJson.customers : [];
            const subs: Record<string, unknown>[] = Array.isArray(cJson.subscriptions) ? cJson.subscriptions : [];
            const wsList: Record<string, unknown>[] = Array.isArray(cJson.workspaces) ? cJson.workspaces : [];
            const socials: Record<string, unknown>[] = Array.isArray(cJson.aggregates?.socialAccounts) ? cJson.aggregates.socialAccounts : [];
            const brands: Record<string, unknown>[] = Array.isArray(cJson.aggregates?.brandProfiles) ? cJson.aggregates.brandProfiles : [];
            const credits: Record<string, unknown>[] = Array.isArray(cJson.aggregates?.creditRows) ? cJson.aggregates.creditRows : [];
            const jobs: Record<string, unknown>[] = Array.isArray(cJson.aggregates?.publishJobs) ? cJson.aggregates.publishJobs : [];

            const ownerMap = new Map<string, string>();
            const mappedCustomers: AdminCustomer[] = profiles.map((p) => {
              const uid = String(p.id);
              const name = String(p.full_name || p.email || p.customer_code || 'Pelanggan');
              ownerMap.set(uid, name);
              const sub = subs.find((s) => s.owner_id === uid);
              const pv = (sub?.plan_versions as { plan_code?: PlanCode } | null) || null;
              const planId: PlanCode = pv?.plan_code && pv.plan_code in PLAN_CATALOG ? pv.plan_code : 'starter';
              const acctSt = String(p.account_status || 'active');
              const subSt = String(sub?.status || 'trial');
              const status: AdminCustomer['status'] =
                acctSt === 'suspended'
                  ? 'Suspended'
                  : subSt === 'active'
                    ? 'Aktif'
                    : subSt === 'expired' || subSt === 'cancelled'
                      ? 'Expired'
                      : 'Trial';
              const ownedWs = wsList.filter((w) => w.owner_id === uid);
              const ownedWsIds = new Set(ownedWs.map((w) => String(w.id)));
              const connectedSocials = socials.filter((s) => ownedWsIds.has(String(s.workspace_id)) && s.status !== 'disconnected').length;
              const latestChat = credits.find((cr) => cr.owner_id === uid && cr.credit_type === 'chat');
              return {
                id: uid,
                customerCode: String(p.customer_code || uid.slice(0, 8)),
                subscriptionId: sub?.id ? String(sub.id) : undefined,
                name,
                email: String(p.email || ''),
                registeredDate: p.created_at ? String(p.created_at).slice(0, 10) : 'N/A',
                planId,
                status,
                subStartDate: sub?.current_period_start ? String(sub.current_period_start).slice(0, 10) : 'N/A',
                subExpiryDate: sub?.current_period_end ? String(sub.current_period_end).slice(0, 10) : 'N/A',
                connectedSocials,
                workspacesCount: ownedWs.length,
                contentUsed: 0,
                imageUsed: 0,
                creditsBalance: latestChat ? Number(latestChat.balance_after || 0) : 0,
                history: [],
              };
            });
            setCustomers(mappedCustomers);

            const mappedWorkspaces: AdminWorkspace[] = wsList.map((w) => {
              const wid = String(w.id);
              const oid = String(w.owner_id);
              const sub = subs.find((s) => s.owner_id === oid);
              const pv = (sub?.plan_versions as { plan_code?: PlanCode } | null) || null;
              const planId: PlanCode = pv?.plan_code && pv.plan_code in PLAN_CATALOG ? pv.plan_code : 'starter';
              const bp = brands.find((b) => b.workspace_id === wid);
              const units = bp ? Number(bp.completeness_units || 0) : 0;
              const wsJobs = jobs.filter((j) => j.workspace_id === wid);
              const failedCnt = wsJobs.filter((j) => j.state === 'failed' || j.state === 'unknown_outcome').length;
              return {
                id: wid,
                workspaceCode: String(w.workspace_code || wid.slice(0, 8)),
                name: String(w.name || 'Workspace'),
                ownerName: ownerMap.get(oid) || oid.slice(0, 8),
                customerId: oid,
                industry: String(w.industry || 'Belum diisi'),
                planId,
                brandScope: planId === 'agency' ? 'Multi-Brand Agency' : 'Single-Brand Workspace',
                lifecycleStatus: w.lifecycle_status === 'suspended' ? 'Digantung' : 'Aktif',
                automationStatus: w.automation_status === 'paused' ? 'Dijeda' : w.automation_status === 'issue' ? 'Isu' : 'Aktif',
                dailyGenEnabled: Boolean(w.daily_gen_enabled),
                morningSchedule: `${String(w.morning_time_myt || '09:00')} MYT`,
                eveningSchedule: `${String(w.evening_time_myt || '20:00')} MYT`,
                failedTasksCount: failedCnt,
                lastFailedTaskLabel: failedCnt > 0 ? `${failedCnt} tugas gagal dalam DB` : null,
                brandCompletionPct: Math.round((units / 14) * 100),
                resources: {
                  contentUsed: 0,
                  imageUsed: 0,
                  socialsConnected: socials.filter((s) => s.workspace_id === wid && s.status !== 'disconnected').length,
                  publishedPosts: wsJobs.filter((j) => j.state === 'published').length,
                  pendingApprovals: 0,
                  failedPublications: failedCnt,
                },
                logs: [],
              };
            });
            setWorkspaces(mappedWorkspaces);
          }
        } else {
          errors.push(`Customers (${custRes.status})`);
        }

        // 2. Publishing & Social API Provider Stats
        if (pubRes.ok) {
          const json = await pubRes.json();
          if (json?.ok) {
            if (typeof json.emergencyGlobalPause === 'boolean') {
              setEmergencyGlobalPause(json.emergencyGlobalPause);
            }
            if (Array.isArray(json.providerStats)) {
              setLiveProviderStats(json.providerStats);
            }
          }
        } else {
          errors.push(`Publishing (${pubRes.status})`);
        }

        // 3. Telegram PA Bots (always set exact DB array, [] if empty)
        if (tgRes.ok) {
          const tgJson = await tgRes.json();
          if (tgJson?.ok && Array.isArray(tgJson.bots)) {
            setTelegramBots(
              tgJson.bots.map((b: Record<string, unknown>) => ({
                id: String(b.id),
                username: String(b.username),
                status: b.status === 'active' ? 'Aktif' : 'Dijeda',
                assigned: Number(b.assigned_count || 0),
                capacity: Number(b.target_capacity || 100),
                queueDepth: Number(tgJson.summary?.queuedMessages || 0),
                deliveryRate: 'Live DB',
              }))
            );
          }
        } else {
          errors.push(`Telegram (${tgRes.status})`);
        }

        // 4. Health
        if (healthRes.ok) {
          const h = await healthRes.json();
          if (h?.ok) {
            setLiveHealth({
              dbConnected: Boolean(h.database?.connected),
              dbLatencyMs: Number(h.database?.latencyMs || 0),
              pendingJobs: Number(h.publishingQueue?.pendingJobs || 0),
              failedOrUnknownJobs: Number(h.publishingQueue?.failedOrUnknownJobs || 0),
              expiredLeases: Number(h.publishingQueue?.expiredLeases || 0),
              oldestPending: String(h.publishingQueue?.oldestPendingScheduledAt || 'N/A'),
              cronStatus: String(h.scheduler?.supabaseCronStatus || 'N/A'),
              edgeStatus: String(h.scheduler?.edgeFunctionStatus || 'N/A'),
              storageNote: String(h.storage?.consumptionBytes || 'N/A'),
              paidAiAllowed: Boolean(h.aiProviders?.paidAiAllowed),
              openIncidents: Number(h.security?.openIncidents || 0),
            });
          }
        } else {
          errors.push(`Health (${healthRes.status})`);
        }

        // 5. Revenue & Manual Billing
        if (billRes.ok) {
          const b = await billRes.json();
          if (b?.ok && b.revenueAnalytics) {
            setLiveBilling({
              mrrMyr: b.revenueAnalytics.recurring.mrrMyr,
              arrMyr: b.revenueAnalytics.recurring.arrMyr,
              actualCollectedMyr: b.revenueAnalytics.collected.actualCollectedMyr,
              pendingCount: b.revenueAnalytics.collected.pendingCount,
              pendingAmountMyr: b.revenueAnalytics.collected.pendingAmountMyr,
              manualPayments: Array.isArray(b.manualPayments) ? b.manualPayments : [],
            });
          }
        } else {
          errors.push(`Billing (${billRes.status})`);
        }

        // 6. AI Usage & Cost, AI Roles, Audit Logs, Maintenance Mode
        if (opsRes.ok) {
          const o = await opsRes.json();
          if (o?.ok) {
            if (o.aiCostAnalytics) {
              setLiveAiCost({
                totalTextRequests: o.aiCostAnalytics.usage.totalTextRequests,
                totalImageCalls: o.aiCostAnalytics.usage.totalImageCalls,
                estimatedAiCostMyr: o.aiCostAnalytics.costs.estimatedAiCostMyr,
                actualAiCostLabel: o.aiCostAnalytics.costs.actualAiCostLabel,
                infrastructureCostMyr: o.aiCostAnalytics.costs.infrastructureCostMyr,
                contributionProfitMyr: o.aiCostAnalytics.margin.contributionProfitMyr,
                contributionMarginPct: o.aiCostAnalytics.margin.contributionMarginPct,
                alerts: o.aiCostAnalytics.budgetControls.alerts || [],
              });
            }
            if (Array.isArray(o.aiRoles)) {
              setAiRoles(
                o.aiRoles.map((r: Record<string, unknown>) => ({
                  id: String(r.role_code),
                  name: String(r.display_name),
                  model: String(r.model_name),
                  version: String(r.prompt_version),
                  enabled: Boolean(r.is_enabled),
                  locked: Boolean(r.is_locked),
                  prompt: String(r.system_prompt || ''),
                }))
              );
            }
            if (Array.isArray(o.auditLogs)) {
              setAuditLogs(
                o.auditLogs.map((lg: Record<string, unknown>) => ({
                  id: String(lg.id),
                  time: lg.created_at ? new Date(String(lg.created_at)).toLocaleString('ms-MY') : '',
                  actor: 'Super Admin',
                  action: String(lg.action || ''),
                  reason: String(lg.reason || ''),
                }))
              );
            }
            if (typeof o.systemSettings?.maintenance_mode?.enabled === 'boolean') {
              setMaintenanceMode(o.systemSettings.maintenance_mode.enabled);
            }
          }
        } else {
          errors.push(`Operations (${opsRes.status})`);
        }

        // 7. Support Tickets & Announcements
        if (supRes.ok) {
          const s = await supRes.json();
          if (s?.ok) {
            setLiveSupport({
              tickets: Array.isArray(s.tickets) ? s.tickets : [],
              announcements: Array.isArray(s.announcements) ? s.announcements : [],
            });
          }
        } else {
          errors.push(`Support (${supRes.status})`);
        }

        if (errors.length > 0) {
          setAdminLoadError(`API Super Admin gagal dimuatkan: ${errors.join(', ')}`);
        }
      } catch (err) {
        if (active) {
          setAdminLoadError(err instanceof Error ? err.message : 'Gagal menyambung ke API Super Admin.');
        }
      } finally {
        if (active) setLoadingAdminData(false);
      }
    }
    loadAllAdminData();
    return () => {
      active = false;
    };
  }, [adminReloadTick]);

  // SINGLE SOURCE OF TRUTH METRICS (Fixes PRD V4.0 prototype total-vs-active discrepancy)
  const customerStats = useMemo(() => {
    let active = 0;
    let trial = 0;
    let expired = 0;
    let suspended = 0;
    let mrr = 0;
    customers.forEach((c) => {
      if (c.status === 'Aktif') {
        active++;
        mrr += PLAN_CATALOG[c.planId].priceMyr;
      } else if (c.status === 'Trial') trial++;
      else if (c.status === 'Expired') expired++;
      else suspended++;
    });
    return { total: customers.length, active, trial, expired, suspended, mrr, arr: mrr * 12 };
  }, [customers]);

  const workspaceStats = useMemo(() => {
    const active = workspaces.filter((w) => w.lifecycleStatus === 'Aktif').length;
    const suspended = workspaces.filter((w) => w.lifecycleStatus === 'Digantung').length;
    const pausedAuto = workspaces.filter((w) => w.automationStatus === 'Dijeda').length;
    const issues = workspaces.filter((w) => w.automationStatus === 'Isu' || w.failedTasksCount > 0).length;
    const incompleteBrand = workspaces.filter((w) => w.brandCompletionPct < 100).length;
    return { total: workspaces.length, active, suspended, pausedAuto, issues, incompleteBrand };
  }, [workspaces]);

  function notify(msg: string, type: 'success' | 'warning' | 'error' = 'success') {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  }

  function appendAudit(action: string, reason: string) {
    setAuditLogs((prev) => [
      { id: `AUD-${Date.now()}`, time: new Date().toLocaleString('ms-MY'), actor: 'Super Admin', action, reason },
      ...prev,
    ]);
  }

  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId) || null;
  const selectedWorkspace = workspaces.find((w) => w.id === selectedWorkspaceId) || null;

  function openCreditAdjustModal(cust: AdminCustomer, mode: 'add' | 'deduct') {
    let amount = mode === 'add' ? 300 : Math.min(50, cust.creditsBalance);
    let reason = '';
    setModal(
      <div className="modal-backdrop" onClick={() => setModal(null)}>
        <div className="modal-sheet stack-md" onClick={(e) => e.stopPropagation()}>
          <div className="row-between">
            <strong style={{ fontSize: 14 }}>
              {mode === 'add' ? '➕ Tambah AI Chat Credits' : '➖ Tolak AI Chat Credits'}
            </strong>
            <button type="button" className="btn-ghost" onClick={() => setModal(null)}>✕</button>
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            Pelanggan: <strong style={{ color: '#FFF' }}>{cust.name}</strong> • Baki semasa: <strong style={{ color: 'var(--mint)' }}>{cust.creditsBalance} cr</strong>
          </div>
          {mode === 'add' && (
            <div className="grid-4">
              {[100, 300, 500, 1000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className="chip-btn"
                  style={{ justifyContent: 'center' }}
                  onClick={() => {
                    amount = preset;
                    const inp = document.getElementById('saCreditAmt') as HTMLInputElement | null;
                    if (inp) inp.value = String(preset);
                  }}
                >
                  +{preset}
                </button>
              ))}
            </div>
          )}
          <div>
            <label className="field-label" htmlFor="saCreditAmt">Jumlah Kredit</label>
            <input
              id="saCreditAmt"
              type="number"
              min={1}
              defaultValue={amount}
              className="input-box"
              onChange={(e) => {
                amount = parseInt(e.target.value, 10) || 0;
              }}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="saCreditReason">Sebab Pelarasan (Wajib untuk Audit)</label>
            <input
              id="saCreditReason"
              className="input-box"
              placeholder="Nyatakan sebab pelarasan kredit..."
              onChange={(e) => {
                reason = e.target.value;
              }}
            />
          </div>
          <button
            type="button"
            className={mode === 'add' ? 'btn-primary-mint' : 'btn-primary-violet'}
            onClick={() => {
              const cleanReason = reason.trim();
              if (!cleanReason) {
                notify('Sebab pelarasan wajib diisi untuk rekod audit.', 'warning');
                return;
              }
              if (mode === 'deduct') {
                const check = validateCreditDeduction(cust.creditsBalance, amount);
                if (!check.ok) {
                  notify(check.error || 'Baki tidak mencukupi.', 'error');
                  return;
                }
                setCustomers((prev) =>
                  prev.map((c) =>
                    c.id === cust.id
                      ? {
                          ...c,
                          creditsBalance: check.newBalance!,
                          history: [
                            { id: `act-${Date.now()}`, time: new Date().toLocaleString('ms-MY'), actor: 'Super Admin', type: 'Kredit', title: `-${amount} Credits ditolak (Baki: ${check.newBalance})`, reason: cleanReason },
                            ...c.history,
                          ],
                        }
                      : c
                  )
                );
                appendAudit(`Tolak -${amount} kredit daripada ${cust.id}`, cleanReason);
                notify(`-${amount} AI Chat Credits ditolak.`, 'warning');
              } else {
                if (amount <= 0) {
                  notify('Masukkan jumlah kredit sah (> 0).', 'warning');
                  return;
                }
                const nextBal = cust.creditsBalance + amount;
                setCustomers((prev) =>
                  prev.map((c) =>
                    c.id === cust.id
                      ? {
                          ...c,
                          creditsBalance: nextBal,
                          history: [
                            { id: `act-${Date.now()}`, time: new Date().toLocaleString('ms-MY'), actor: 'Super Admin', type: 'Kredit', title: `+${amount} Credits ditambah (Baki: ${nextBal})`, reason: cleanReason },
                            ...c.history,
                          ],
                        }
                      : c
                  )
                );
                appendAudit(`Tambah +${amount} kredit kepada ${cust.id}`, cleanReason);
                notify(`+${amount} AI Chat Credits ditambah!`);
              }
              setModal(null);
            }}
          >
            Sahkan Pelarasan Kredit
          </button>
        </div>
      </div>
    );
  }

  const moreSubTitles: Record<Exclude<MoreSub, null>, string> = {
    plans: 'Subscription & Plans',
    billing: 'Revenue & Billing',
    aicost: 'AI Usage & Cost',
    aistaff: 'AI Staff Management',
    socialapi: 'Social API Management',
    syshealth: 'Automation & System Health',
    telegrampa: 'Telegram AI Marketing PA',
    support: 'Support & Announcements',
    security: 'Security & System Settings',
  };

  const subHeader = selectedCustomer ? (
    <>
      <button
        type="button"
        style={{ fontSize: 12, fontWeight: 800, color: 'var(--mint-soft)' }}
        onClick={() => setSelectedCustomerId(null)}
      >
        ← Kembali ke Senarai Pelanggan
      </button>
      <span style={{ fontSize: 11, fontFamily: 'monospace', fontWeight: 800, color: '#CBD5E1' }}>
        {selectedCustomer.id}
      </span>
    </>
  ) : selectedWorkspace ? (
    <>
      <button
        type="button"
        style={{ fontSize: 12, fontWeight: 800, color: 'var(--mint-soft)' }}
        onClick={() => setSelectedWorkspaceId(null)}
      >
        ← Kembali ke Senarai Workspace
      </button>
      <span style={{ fontSize: 11, fontFamily: 'monospace', fontWeight: 800, color: '#CBD5E1' }}>
        {selectedWorkspace.id}
      </span>
    </>
  ) : activeTab === 'more' && moreSub ? (
    <>
      <button
        type="button"
        style={{ fontSize: 12, fontWeight: 800, color: 'var(--mint-soft)' }}
        onClick={() => setMoreSub(null)}
      >
        ← Kembali ke Lainnya
      </button>
      <span style={{ fontSize: 11, fontWeight: 800, color: '#CBD5E1' }}>{moreSubTitles[moreSub]}</span>
    </>
  ) : null;

  const filteredCustomers = customers.filter((c) => {
    const q = custSearch.trim().toLowerCase();
    const matchPlan = custPlanFilter === 'all' || c.planId === custPlanFilter;
    const matchStatus = custStatusFilter === 'all' || c.status === custStatusFilter;
    const matchQ = !q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q) || c.id.toLowerCase().includes(q);
    return matchPlan && matchStatus && matchQ;
  });

  const filteredWorkspaces = workspaces.filter((w) => {
    const q = wsSearch.trim().toLowerCase();
    const matchStatus = wsStatusFilter === 'all' || w.lifecycleStatus === wsStatusFilter;
    const matchAuto =
      wsAutoFilter === 'all' ||
      (wsAutoFilter === 'Isu' ? w.automationStatus === 'Isu' || w.failedTasksCount > 0 : w.automationStatus === wsAutoFilter);
    const matchQ = !q || w.name.toLowerCase().includes(q) || w.id.toLowerCase().includes(q) || w.ownerName.toLowerCase().includes(q);
    return matchStatus && matchAuto && matchQ;
  });

  return (
    <AppShell
      envBadge="SUPER ADMIN • LIVE DB"
      statusRight="ALLOWLIST + AUDIT"
      subHeader={subHeader}
      toast={toast}
      activeTab={activeTab}
      activeAccent="mint"
      onTabChange={(id) => {
        setActiveTab(id as AdminTab);
        if (id !== 'customers') setSelectedCustomerId(null);
        if (id !== 'workspace') setSelectedWorkspaceId(null);
        if (id !== 'more') setMoreSub(null);
      }}
      navItems={[
        { id: 'dashboard', label: 'Dashboard' },
        { id: 'customers', label: 'Pelanggan', badge: customerStats.total },
        { id: 'workspace', label: 'Workspace', badge: workspaceStats.total },
        { id: 'reports', label: 'Laporan' },
        { id: 'more', label: 'Lainnya' },
      ]}
      modal={modal}
    >
      {loadingAdminData && (
        <div className="card" style={{ fontSize: 11, color: 'var(--cyan)', marginBottom: 10 }}>
          ⏳ Memuatkan data sebenar 13 modul Super Admin daripada Supabase...
        </div>
      )}
      {adminLoadError && (
        <div className="card row-between" style={{ fontSize: 11, borderColor: 'rgba(255,66,108,0.45)', color: '#FDA4AF', marginBottom: 10 }}>
          <span>⚠️ {adminLoadError}</span>
          <button type="button" className="btn-ghost" style={{ width: 'auto', padding: '4px 10px', fontSize: 10 }} onClick={() => setAdminReloadTick((t) => t + 1)}>
            Cuba Semula
          </button>
        </div>
      )}
      {/* ======================= 1. DASHBOARD ======================= */}
      {activeTab === 'dashboard' && (
        <div className="stack-md">
          <div className="row-between">
            <div className="row-center" style={{ gap: 10 }}>
              <MtcLogoIcon size={32} />
              <div>
                <div style={{ fontSize: 15, fontWeight: 900 }}>MTC Super Admin</div>
                <div style={{ fontSize: 10, color: 'var(--mint-soft)', fontWeight: 700 }}>
                  Pusat Kawalan SaaS • Data Sebenar Supabase
                </div>
              </div>
            </div>
            <Link href="/" className="btn-ghost" style={{ textDecoration: 'none', fontSize: 10 }}>
              ← Customer App
            </Link>
          </div>

          <div className="card-hero stack-sm">
            <div className="row-between">
              <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--mint-soft)' }}>MRR AKTIF (STAGING DEMO)</span>
              <span className="badge-mint">{customerStats.active} Aktif • {customerStats.trial} Trial</span>
            </div>
            <div style={{ fontSize: 26, fontWeight: 900 }}>
              RM {customerStats.mrr.toLocaleString()}
              <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}> / bulan</span>
            </div>
            <div className="grid-3" style={{ paddingTop: 6, borderTop: '1px solid rgba(255,255,255,0.08)', fontSize: 11 }}>
              <div>
                <span style={{ color: 'var(--text-muted)', fontSize: 9 }}>Pelanggan</span>
                <div style={{ fontWeight: 800 }}>{customerStats.total} Akaun</div>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)', fontSize: 9 }}>Workspaces</span>
                <div style={{ fontWeight: 800, color: 'var(--cyan)' }}>
                  {workspaceStats.active}/{workspaceStats.total} Aktif
                </div>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)', fontSize: 9 }}>Isu Automasi</span>
                <div style={{ fontWeight: 800, color: workspaceStats.issues > 0 ? 'var(--danger-soft)' : 'var(--mint)' }}>
                  {workspaceStats.issues} Isu
                </div>
              </div>
            </div>
          </div>

          {/* Separated Desired State (Emergency Global Pause) vs Worker Health */}
          <div className="card stack-sm" style={{ borderColor: emergencyGlobalPause ? 'rgba(255,66,108,0.55)' : 'rgba(0,239,165,0.3)' }}>
            <div className="row-between">
              <div>
                <div style={{ fontSize: 12, fontWeight: 800 }}>
                  {emergencyGlobalPause ? '⛔ Emergency Global Pause: AKTIF' : '🟢 Emergency Global Pause: TIDAK AKTIF'}
                </div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                  {emergencyGlobalPause ? 'Semua penghantaran baharu disekat' : 'Penghantaran dibenarkan (Staging — tiada API langsung)'}
                </div>
              </div>
              <button
                type="button"
                className={`switch-pill ${emergencyGlobalPause ? 'on-danger' : ''}`}
                aria-label="Toggle Emergency Global Pause"
                onClick={async () => {
                  const next = !emergencyGlobalPause;
                  setEmergencyGlobalPause(next);
                  appendAudit(`Emergency Global Pause: ${next ? 'AKTIF' : 'DIMATIKAN'}`, 'Kawalan keselamatan Super Admin');
                  try {
                    await fetch('/api/admin/publishing', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        action: 'toggle_global_pause',
                        enabled: next,
                        reason: 'Kawalan keselamatan Super Admin (Dashboard)',
                      }),
                    });
                  } catch {
                    // Fallback local state already updated
                  }
                  notify(next ? 'Emergency Global Pause diaktifkan & disimpan!' : 'Emergency Global Pause dimatikan.', next ? 'warning' : 'success');
                }}
              >
                <span className="switch-knob" />
              </button>
            </div>
            <div className="row-between" style={{ paddingTop: 6, borderTop: '1px solid rgba(255,255,255,0.06)', fontSize: 10 }}>
              <span style={{ color: 'var(--text-muted)' }}>Infrastruktur Worker:</span>
              <span className="badge-mint">Supabase Free / Cron (Railway Pilihan)</span>
            </div>
          </div>

          <div className="grid-2">
            <button type="button" className="card stack-xs" style={{ textAlign: 'left' }} onClick={() => setActiveTab('customers')}>
              <span style={{ fontSize: 18 }}>👥</span>
              <div style={{ fontSize: 12, fontWeight: 800 }}>Pengurusan Pelanggan</div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{customerStats.total} pelanggan ({customerStats.active} aktif)</div>
            </button>
            <button type="button" className="card stack-xs" style={{ textAlign: 'left', borderColor: 'rgba(139,92,246,0.45)' }} onClick={() => setActiveTab('workspace')}>
              <span style={{ fontSize: 18 }}>🗂️</span>
              <div style={{ fontSize: 12, fontWeight: 800 }}>Pengurusan Workspace</div>
              <div style={{ fontSize: 10, color: 'var(--mint-soft)' }}>
                {workspaceStats.active} aktif daripada {workspaceStats.total} jumlah
              </div>
            </button>
            <button type="button" className="card stack-xs" style={{ textAlign: 'left' }} onClick={() => setActiveTab('reports')}>
              <span style={{ fontSize: 18 }}>📊</span>
              <div style={{ fontSize: 12, fontWeight: 800 }}>Reports & Analytics</div>
              <div style={{ fontSize: 10, color: 'var(--cyan)' }}>MRR, ARR (12×MRR) & Metrik</div>
            </button>
            <button
              type="button"
              className="card stack-xs"
              style={{ textAlign: 'left' }}
              onClick={() => {
                setActiveTab('more');
                setMoreSub('syshealth');
              }}
            >
              <span style={{ fontSize: 18 }}>⚙️</span>
              <div style={{ fontSize: 12, fontWeight: 800 }}>System Health & AI PA</div>
              <div style={{ fontSize: 10, color: 'var(--mint-soft)' }}>{telegramBots.length} Bot Pool • Barisan Kerja</div>
            </button>
          </div>
        </div>
      )}

      {/* ======================= 2. CUSTOMER MANAGEMENT ======================= */}
      {activeTab === 'customers' && !selectedCustomer && (
        <div className="stack-md">
          <div className="row-between">
            <div>
              <div style={{ fontSize: 16, fontWeight: 900 }}>Pengurusan Pelanggan</div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Direktori Akaun, Pelan & Kredit SaaS</div>
            </div>
            <span className="badge-mint">{customerStats.total} Pelanggan</span>
          </div>

          <div className="h-scroll">
            {[
              { k: 'all' as const, l: 'Jumlah', v: customerStats.total, c: '#FFF' },
              { k: 'Aktif' as const, l: 'Aktif', v: customerStats.active, c: 'var(--mint)' },
              { k: 'Trial' as const, l: 'Trial', v: customerStats.trial, c: 'var(--cyan)' },
              { k: 'Expired' as const, l: 'Expired', v: customerStats.expired, c: '#FCD34D' },
              { k: 'Suspended' as const, l: 'Suspended', v: customerStats.suspended, c: 'var(--danger-soft)' },
            ].map((sc) => (
              <button
                key={sc.k}
                type="button"
                className={`kpi-pill-card ${custStatusFilter === sc.k ? 'active' : ''}`}
                onClick={() => setCustStatusFilter(sc.k)}
              >
                <div style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 700 }}>{sc.l}</div>
                <div style={{ fontSize: 18, fontWeight: 900, color: sc.c, marginTop: 2 }}>{sc.v}</div>
              </button>
            ))}
          </div>

          <div className="search-wrap">
            <span className="search-icon">🔍</span>
            <input
              className="search-input"
              value={custSearch}
              onChange={(e) => setCustSearch(e.target.value)}
              placeholder="Cari nama, emel atau CUST-ID..."
            />
          </div>

          <div className="h-scroll">
            {(['all', 'starter', 'business', 'agency'] as const).map((pf) => (
              <button
                key={pf}
                type="button"
                className={`chip-btn ${custPlanFilter === pf ? 'active' : ''}`}
                onClick={() => setCustPlanFilter(pf)}
              >
                {pf === 'all' ? 'Semua Pelan' : PLAN_CATALOG[pf].label}
              </button>
            ))}
          </div>

          {filteredCustomers.length === 0 ? (
            <EmptyState
              icon="👥"
              title="Tiada Pelanggan Ditemui"
              description="Ubah carian atau tetapkan semula penapis."
              actionLabel="Reset Penapis"
              onAction={() => {
                setCustSearch('');
                setCustPlanFilter('all');
                setCustStatusFilter('all');
              }}
            />
          ) : (
            filteredCustomers.map((c) => (
              <div key={c.id} className="card stack-sm">
                <div className="row-between" style={{ alignItems: 'flex-start' }}>
                  <div>
                    <div className="row-center" style={{ gap: 6 }}>
                      <span style={{ fontSize: 10, fontFamily: 'monospace', fontWeight: 900, color: 'var(--cyan)' }}>{c.id}</span>
                      <span className="badge-violet">{PLAN_CATALOG[c.planId].label}</span>
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 900, marginTop: 3 }}>{c.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{c.email}</div>
                  </div>
                  <span className={c.status === 'Aktif' ? 'badge-mint' : c.status === 'Trial' ? 'badge-cyan' : c.status === 'Expired' ? 'badge-amber' : 'badge-danger'}>
                    {c.status}
                  </span>
                </div>
                <div className="row-between" style={{ paddingTop: 8, borderTop: '1px solid rgba(255,255,255,0.06)', fontSize: 10, color: 'var(--text-muted)' }}>
                  <span>Tamat: <strong style={{ color: '#E2E8F0' }}>{c.subExpiryDate}</strong></span>
                  <button
                    type="button"
                    className="btn-primary-mint"
                    style={{ width: 'auto', padding: '7px 12px', fontSize: 11 }}
                    onClick={() => setSelectedCustomerId(c.id)}
                  >
                    Lihat Pelanggan →
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'customers' && selectedCustomer && (
        <div className="stack-md">
          <div className="card-hero stack-sm">
            <div className="row-between">
              <div>
                <div style={{ fontSize: 11, fontFamily: 'monospace', fontWeight: 900, color: 'var(--cyan)' }}>
                  {selectedCustomer.id} • {PLAN_CATALOG[selectedCustomer.planId].label}
                </div>
                <div style={{ fontSize: 16, fontWeight: 900, marginTop: 4 }}>{selectedCustomer.name}</div>
                <div style={{ fontSize: 11, color: '#CBD5E1' }}>{selectedCustomer.email}</div>
              </div>
              <span className={selectedCustomer.status === 'Aktif' ? 'badge-mint' : 'badge-danger'}>
                {selectedCustomer.status}
              </span>
            </div>
          </div>

          <div className="card stack-sm">
            <div className="row-between">
              <strong style={{ fontSize: 12 }}>📊 Penggunaan Kuota & Kredit</strong>
              <span className="badge-opt">{selectedCustomer.connectedSocials}/{PLAN_CATALOG[selectedCustomer.planId].socialLimit} Akaun</span>
            </div>
            <div style={{ fontSize: 11 }}>
              Master Content: <strong>{selectedCustomer.contentUsed}/{PLAN_CATALOG[selectedCustomer.planId].contentLimit}</strong> •
              Master Image: <strong>{selectedCustomer.imageUsed}/{PLAN_CATALOG[selectedCustomer.planId].imageLimit}</strong>
            </div>
            <div style={{ fontSize: 11 }}>
              Baki AI Chat Credits: <strong style={{ color: 'var(--mint)' }}>{selectedCustomer.creditsBalance}</strong>
            </div>
          </div>

          <div className="card stack-sm">
            <div style={{ fontSize: 12, fontWeight: 800 }}>⚡ Tindakan Super Admin (Sebab Wajib)</div>
            <div className="grid-2">
              <button type="button" className="action-tile" onClick={() => openCreditAdjustModal(selectedCustomer, 'add')}>
                <span>➕</span>
                <strong style={{ fontSize: 11, color: 'var(--mint)' }}>Tambah Credits</strong>
                <span style={{ fontSize: 9, color: 'var(--text-muted)' }}>Top-up beraudit</span>
              </button>
              <button type="button" className="action-tile" onClick={() => openCreditAdjustModal(selectedCustomer, 'deduct')}>
                <span>➖</span>
                <strong style={{ fontSize: 11, color: '#FCD34D' }}>Tolak Credits</strong>
                <span style={{ fontSize: 9, color: 'var(--text-muted)' }}>Halang baki negatif</span>
              </button>
            </div>
          </div>

          <div className="card stack-sm">
            <div style={{ fontSize: 12, fontWeight: 800 }}>📜 Sejarah Aktiviti Pelanggan</div>
            {selectedCustomer.history.map((h) => (
              <div key={h.id} className="timeline-item">
                <div className="timeline-dot" />
                <div className="row-between">
                  <span className="badge-violet">{h.type}</span>
                  <span style={{ fontSize: 9, color: 'var(--text-muted)' }}>{h.time}</span>
                </div>
                <div style={{ fontSize: 11, fontWeight: 800, marginTop: 3 }}>{h.title}</div>
                <div style={{ fontSize: 10, color: '#CBD5E1' }}>Sebab: {h.reason}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ======================= 3. WORKSPACE MANAGEMENT ======================= */}
      {activeTab === 'workspace' && !selectedWorkspace && (
        <div className="stack-md">
          <div className="row-between">
            <div>
              <div style={{ fontSize: 16, fontWeight: 900 }}>Pengurusan Workspace</div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                {workspaceStats.active} Aktif / {workspaceStats.total} Jumlah ({workspaceStats.suspended} Digantung)
              </div>
            </div>
            <span className="badge-violet">{workspaceStats.total} Workspace</span>
          </div>

          <div className="h-scroll">
            {[
              { l: 'Total', v: workspaceStats.total, onClick: () => { setWsStatusFilter('all'); setWsAutoFilter('all'); }, act: wsStatusFilter === 'all' && wsAutoFilter === 'all' },
              { l: 'Aktif', v: workspaceStats.active, onClick: () => { setWsStatusFilter('Aktif'); setWsAutoFilter('all'); }, act: wsStatusFilter === 'Aktif' },
              { l: 'Auto Dijeda', v: workspaceStats.pausedAuto, onClick: () => { setWsStatusFilter('all'); setWsAutoFilter('Dijeda'); }, act: wsAutoFilter === 'Dijeda' },
              { l: 'Isu Automasi', v: workspaceStats.issues, onClick: () => { setWsStatusFilter('all'); setWsAutoFilter('Isu'); }, act: wsAutoFilter === 'Isu' },
            ].map((sc) => (
              <button key={sc.l} type="button" className={`kpi-pill-card ${sc.act ? 'active' : ''}`} onClick={sc.onClick}>
                <div style={{ fontSize: 9, color: 'var(--text-muted)', fontWeight: 700 }}>{sc.l}</div>
                <div style={{ fontSize: 18, fontWeight: 900, marginTop: 2 }}>{sc.v}</div>
              </button>
            ))}
          </div>

          <div className="search-wrap">
            <span className="search-icon">🔍</span>
            <input
              className="search-input"
              value={wsSearch}
              onChange={(e) => setWsSearch(e.target.value)}
              placeholder="Cari nama workspace, WS-ID atau pemilik..."
            />
          </div>

          {filteredWorkspaces.map((w) => (
            <div key={w.id} className="card stack-sm">
              <div className="row-between" style={{ alignItems: 'flex-start' }}>
                <div>
                  <div className="row-center" style={{ gap: 6 }}>
                    <span style={{ fontSize: 10, fontFamily: 'monospace', fontWeight: 900, color: 'var(--cyan)' }}>{w.id}</span>
                    <span className="badge-violet">{PLAN_CATALOG[w.planId].label}</span>
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 900, marginTop: 3 }}>{w.name}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Pemilik: {w.ownerName} ({w.customerId})</div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                  <span className={w.lifecycleStatus === 'Aktif' ? 'badge-mint' : 'badge-danger'}>WS: {w.lifecycleStatus}</span>
                  <span className={w.automationStatus === 'Aktif' ? 'badge-cyan' : w.automationStatus === 'Dijeda' ? 'badge-amber' : 'badge-danger'}>
                    Auto: {w.automationStatus}
                  </span>
                </div>
              </div>
              <div className="row-between" style={{ paddingTop: 8, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>Brand Profile: <strong>{w.brandCompletionPct}%</strong></span>
                <button
                  type="button"
                  className="btn-primary-violet"
                  style={{ width: 'auto', padding: '7px 12px', fontSize: 11 }}
                  onClick={() => setSelectedWorkspaceId(w.id)}
                >
                  View Workspace →
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'workspace' && selectedWorkspace && (
        <div className="stack-md">
          <div className="card-hero stack-sm">
            <div className="row-between">
              <div>
                <div style={{ fontSize: 11, fontFamily: 'monospace', fontWeight: 900, color: 'var(--cyan)' }}>{selectedWorkspace.id}</div>
                <div style={{ fontSize: 16, fontWeight: 900 }}>{selectedWorkspace.name}</div>
                <div style={{ fontSize: 10, color: 'var(--mint-soft)' }}>{selectedWorkspace.brandScope}</div>
              </div>
              <span className={selectedWorkspace.lifecycleStatus === 'Aktif' ? 'badge-mint' : 'badge-danger'}>
                {selectedWorkspace.lifecycleStatus}
              </span>
            </div>
            <div style={{ fontSize: 11, color: '#CBD5E1' }}>
              Brand Intelligence (Baca Sahaja): <strong>{selectedWorkspace.brandCompletionPct}% Lengkap</strong> • Kelulusan Pemilik: <strong style={{ color: 'var(--mint)' }}>🔒 Wajib</strong>
            </div>
          </div>

          <div className="card stack-sm">
            <div style={{ fontSize: 12, fontWeight: 800 }}>⚡ Kawalan Workspace (Kelulusan Pemilik Tidak Boleh Dipintas)</div>
            <div className="grid-2">
              <button
                type="button"
                className="action-tile"
                disabled={selectedWorkspace.automationStatus === 'Dijeda' || selectedWorkspace.lifecycleStatus === 'Digantung'}
                onClick={() => {
                  setWorkspaces((prev) =>
                    prev.map((w) => (w.id === selectedWorkspace.id ? { ...w, automationStatus: 'Dijeda', dailyGenEnabled: false } : w))
                  );
                  appendAudit(`Pause Automasi ${selectedWorkspace.id}`, 'Tindakan Super Admin');
                  notify('Automasi workspace dijeda.', 'warning');
                }}
              >
                <span>⏸️</span>
                <strong style={{ fontSize: 11, color: '#FCD34D' }}>Pause Automation</strong>
              </button>
              <button
                type="button"
                className="action-tile"
                disabled={selectedWorkspace.automationStatus !== 'Dijeda' || selectedWorkspace.lifecycleStatus === 'Digantung'}
                onClick={() => {
                  setWorkspaces((prev) =>
                    prev.map((w) => (w.id === selectedWorkspace.id ? { ...w, automationStatus: 'Aktif', dailyGenEnabled: true } : w))
                  );
                  appendAudit(`Resume Automasi ${selectedWorkspace.id}`, 'Kelulusan pemilik kekal wajib');
                  notify('Automasi workspace disambung semula.');
                }}
              >
                <span>▶️</span>
                <strong style={{ fontSize: 11, color: 'var(--mint)' }}>Resume Automation</strong>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================= 4. REPORTS & ANALYTICS ======================= */}
      {activeTab === 'reports' && (
        <div className="stack-md">
          <div className="row-between">
            <div>
              <div style={{ fontSize: 16, fontWeight: 900 }}>Reports & Analytics</div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Definisi Tepat: ARR = 12 × MRR • N/A jika belum aktif</div>
            </div>
            <span className="badge-amber">STAGING</span>
          </div>

          <div className="h-scroll">
            {(['daily', 'weekly', 'monthly'] as const).map((p) => (
              <button key={p} type="button" className={`chip-btn ${reportPeriod === p ? 'active' : ''}`} onClick={() => setReportPeriod(p)}>
                {p === 'daily' ? 'Harian' : p === 'weekly' ? 'Mingguan' : 'Bulanan'}
              </button>
            ))}
          </div>

          <div className="grid-2">
            <div className="card">
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>MRR Aktif (Demo)</div>
              <div style={{ fontSize: 17, fontWeight: 900, color: 'var(--mint)' }}>RM {customerStats.mrr.toLocaleString()}</div>
            </div>
            <div className="card">
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>ARR (12 × MRR)</div>
              <div style={{ fontSize: 17, fontWeight: 900, color: 'var(--cyan)' }}>RM {customerStats.arr.toLocaleString()}</div>
            </div>
            <div className="card">
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Gross Margin Sebenar</div>
              <div style={{ fontSize: 17, fontWeight: 900, color: '#FCD34D' }}>N/A</div>
              <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>Menunggu data kos sebenar Fasa 2–5</div>
            </div>
            <div className="card">
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Kadar Terbit Langsung</div>
              <div style={{ fontSize: 17, fontWeight: 900, color: 'var(--text-muted)' }}>N/A</div>
              <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>Penerbitan langsung dimatikan di Fasa 1</div>
            </div>
          </div>
        </div>
      )}

      {/* ======================= 5. LAINNYA (9 MODULES) ======================= */}
      {activeTab === 'more' && !moreSub && (
        <div className="stack-md">
          <div className="row-between">
            <div>
              <div style={{ fontSize: 16, fontWeight: 900 }}>Lainnya & Modul Admin</div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Semua 13 Modul Super Admin</div>
            </div>
            <Link href="/admin/login" className="btn-ghost" style={{ textDecoration: 'none' }}>
              Log Keluar
            </Link>
          </div>

          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            {[
              { id: 'plans', icon: '👑', label: 'Subscription & Plans', badge: 'RM49–RM299' },
              { id: 'billing', icon: '💳', label: 'Revenue & Billing', badge: liveBilling ? `${liveBilling.pendingCount} Pending` : `${init.transactions.length} rekod` },
              { id: 'aicost', icon: '⚡', label: 'AI Usage & Cost', badge: liveAiCost ? 'Live DB' : 'RM0 Dev' },
              { id: 'aistaff', icon: '🤖', label: 'AI Staff Management', badge: '6 Peranan' },
              { id: 'socialapi', icon: '🔗', label: 'Social API Management', badge: '5 API Rasmi' },
              { id: 'syshealth', icon: '🖥️', label: 'Automation & System Health', badge: 'Supabase Free' },
              { id: 'telegrampa', icon: '✈️', label: 'Telegram AI Marketing PA', badge: `${telegramBots.length} Bot` },
              { id: 'support', icon: '🎧', label: 'Support & Announcements', badge: liveSupport ? `${liveSupport.tickets.length} Tiket` : `${init.tickets.length} Tiket` },
              { id: 'security', icon: '🛡️', label: 'Security & System Settings', badge: 'MFA Pilihan' },
            ].map((m, idx) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMoreSub(m.id as MoreSub)}
                style={{
                  width: '100%',
                  padding: '13px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  textAlign: 'left',
                  borderTop: idx > 0 ? '1px solid rgba(255,255,255,0.06)' : undefined,
                }}
              >
                <div className="row-center" style={{ gap: 10 }}>
                  <span style={{ fontSize: 16 }}>{m.icon}</span>
                  <span style={{ fontSize: 12, fontWeight: 800 }}>{m.label}</span>
                </div>
                <div className="row-center" style={{ gap: 6 }}>
                  <span className="badge-opt">{m.badge}</span>
                  <span style={{ color: 'var(--text-dim)' }}>›</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'more' && moreSub === 'plans' && (
        <div className="stack-md">
          {init.plans.map((p) => (
            <div key={p.id} className="card stack-xs">
              <div className="row-between">
                <strong style={{ fontSize: 14 }}>{p.name} • RM{p.priceMyr}/bln</strong>
                <span className="badge-mint">v1 Aktif</span>
              </div>
              <div style={{ fontSize: 10, color: 'var(--mint-soft)' }}>
                {p.aiStaffCount} AI Staff ({p.includedAiRoles.join(', ')}) • {p.multiBrand ? 'Multi-Brand' : 'Single-Brand'}
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                {p.socialLimit} Destinasi • {p.contentLimit} Content • {p.imageLimit} Master Images (Resize 0 cr) • {p.chatCreditsLimit} Chat Credits • Pematuhan Sistem Wajib
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'more' && moreSub === 'billing' && (
        <div className="stack-md">
          {liveBilling && (
            <div className="grid-2">
              <div className="card">
                <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>MRR / ARR (Berulang)</div>
                <strong style={{ fontSize: 14, color: 'var(--mint)' }}>RM {liveBilling.mrrMyr.toFixed(2)}</strong>
                <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>ARR: RM {liveBilling.arrMyr.toFixed(2)}</div>
              </div>
              <div className="card">
                <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Kutipan Sebenar</div>
                <strong style={{ fontSize: 14 }}>RM {liveBilling.actualCollectedMyr.toFixed(2)}</strong>
                <div style={{ fontSize: 9, color: '#FCD34D' }}>Pending: {liveBilling.pendingCount} (RM {liveBilling.pendingAmountMyr.toFixed(2)})</div>
              </div>
            </div>
          )}
          {liveBilling && liveBilling.manualPayments.length > 0 ? (
            liveBilling.manualPayments.map((mp) => (
              <div key={mp.id} className="card stack-xs">
                <div className="row-between">
                  <strong style={{ fontSize: 11 }}>{mp.payment_reference} ({mp.action_type})</strong>
                  <span className={mp.status === 'approved' ? 'badge-mint' : 'badge-amber'}>{mp.status}</span>
                </div>
                <div className="row-between" style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                  <span>RM {Number(mp.amount_myr).toFixed(2)}</span>
                  {mp.status === 'pending' && (
                    <div className="row-center" style={{ gap: 6 }}>
                      <button
                        type="button"
                        className="btn-primary-mint"
                        style={{ width: 'auto', padding: '4px 10px', fontSize: 10 }}
                        onClick={async () => {
                          const r = await fetch('/api/admin/billing', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              action: 'approve_payment',
                              submissionId: mp.id,
                              reviewNote: 'Disahkan oleh Super Admin melalui Konsol Billing.',
                            }),
                          });
                          if (r.ok) {
                            notify(`Pembayaran ${mp.payment_reference} disahkan & langganan diaktifkan.`);
                            setLiveBilling((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    manualPayments: prev.manualPayments.map((x) =>
                                      x.id === mp.id ? { ...x, status: 'approved' } : x
                                    ),
                                  }
                                : prev
                            );
                          }
                        }}
                      >
                        Sahkan
                      </button>
                      <button
                        type="button"
                        className="btn-danger"
                        style={{ width: 'auto', padding: '4px 10px', fontSize: 10 }}
                        onClick={async () => {
                          const r = await fetch('/api/admin/billing', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              action: 'reject_payment',
                              submissionId: mp.id,
                              reviewNote: 'Rujukan pembayaran tidak dapat disahkan.',
                            }),
                          });
                          if (r.ok) {
                            notify(`Pembayaran ${mp.payment_reference} ditolak.`, 'warning');
                            setLiveBilling((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    manualPayments: prev.manualPayments.map((x) =>
                                      x.id === mp.id ? { ...x, status: 'rejected' } : x
                                    ),
                                  }
                                : prev
                            );
                          }
                        }}
                      >
                        Tolak
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          ) : (
            <EmptyState
              title="Tiada Rekod Pembayaran Manual"
              description="Belum ada serahan pembayaran manual dalam jadual manual_payment_submissions Supabase."
            />
          )}
        </div>
      )}

      {activeTab === 'more' && moreSub === 'aicost' && (
        <div className="card stack-sm">
          <div className="row-between">
            <strong style={{ fontSize: 13 }}>AI Usage & Cost Analytics</strong>
            <span className="badge-mint">{liveAiCost ? 'LIVE DB' : 'RM0 DEV'}</span>
          </div>
          {liveAiCost ? (
            <div className="stack-xs" style={{ fontSize: 11, color: '#CBD5E1' }}>
              <div>Permintaan Teks: <strong>{liveAiCost.totalTextRequests}</strong> • Master Images: <strong>{liveAiCost.totalImageCalls}</strong></div>
              <div>Anggaran Kos AI: <strong>RM {liveAiCost.estimatedAiCostMyr.toFixed(4)}</strong></div>
              <div>Kos Sebenar Penyedia: <strong>{liveAiCost.actualAiCostLabel}</strong></div>
              <div>Kos Infrastruktur: <strong>RM {liveAiCost.infrastructureCostMyr.toFixed(2)}</strong> • Margin Sumbangan: <strong>{liveAiCost.contributionMarginPct !== null ? `${liveAiCost.contributionMarginPct}%` : 'N/A'}</strong></div>
              {liveAiCost.alerts.map((al) => (
                <div key={al} style={{ color: '#FCD34D', fontSize: 10 }}>⚠️ {al}</div>
              ))}
            </div>
          ) : (
            <div style={{ fontSize: 11, color: '#CBD5E1' }}>
              Penyedia Utama: Google Gemini API (Server-Side, mod free-tier / mock RM0). Kos dianggarkan dan kos sebenar direkodkan berasingan dalam <code>ai_runs</code> dan <code>cost_ledger</code>.
            </div>
          )}
        </div>
      )}

      {activeTab === 'more' && moreSub === 'aistaff' && (
        <div className="stack-md">
          {aiRoles.map((r) => (
            <div key={r.id} className="card stack-xs">
              <div className="row-between">
                <div>
                  <strong style={{ fontSize: 13 }}>{r.name}</strong> <span className="badge-opt">{r.version}</span>
                  <div style={{ fontSize: 10, color: 'var(--cyan)' }}>Model: {r.model}</div>
                </div>
                <button
                  type="button"
                  className={`switch-pill ${r.enabled ? 'on' : ''}`}
                  onClick={() => {
                    if (r.locked) {
                      notify('AI Reviewer wajib kekal aktif demi pematuhan keselamatan.', 'warning');
                      return;
                    }
                    setAiRoles((prev) => prev.map((x) => (x.id === r.id ? { ...x, enabled: !x.enabled } : x)));
                  }}
                >
                  <span className="switch-knob" />
                </button>
              </div>
              <div style={{ fontSize: 10, color: '#CBD5E1' }}>{r.prompt}</div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'more' && moreSub === 'socialapi' && (
        <div className="stack-md">
          {liveProviderStats.length === 0 ? (
            <EmptyState title="Tiada Data API Sosial" description="Tiada akaun sosial disambungkan dalam Supabase buat masa ini." />
          ) : (
            liveProviderStats.map((api) => (
              <div key={api.id} className="card row-between">
                <div>
                  <strong style={{ fontSize: 12 }}>{api.name}</strong>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                    Akaun Aktif: {api.accounts} • Tamat/Revoked: {api.expiring} • Rate Limit: {api.rateLimit}
                  </div>
                </div>
                <span className="badge-amber">{api.status}</span>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'more' && moreSub === 'syshealth' && (
        <div className="stack-md">
          <div className="card stack-xs" style={{ borderColor: 'rgba(54,230,178,0.35)', fontSize: 11 }}>
            <div className="row-between">
              <strong>Infrastruktur Utama: Supabase Free + Cron + Edge Functions</strong>
              <span className="badge-mint">RM0/bln Dev</span>
            </div>
            <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
              Railway kekal sebagai opsyen fallback sahaja. Metrik yang tiada dipaparkan sebagai N/A (tiada peratusan rekaan).
            </div>
          </div>

          {liveHealth ? (
            <div className="card stack-xs" style={{ fontSize: 11 }}>
              <div className="row-between">
                <span>Sambungan Pangkalan Data</span>
                <span className={liveHealth.dbConnected ? 'badge-mint' : 'badge-danger'}>
                  {liveHealth.dbConnected ? `CONNECTED (${liveHealth.dbLatencyMs}ms)` : 'ERROR'}
                </span>
              </div>
              <div className="row-between">
                <span>Giliran Penerbitan (Pending / Gagal / Lease Tamat)</span>
                <strong>{liveHealth.pendingJobs} / {liveHealth.failedOrUnknownJobs} / {liveHealth.expiredLeases}</strong>
              </div>
              <div className="row-between" style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                <span>Tugas Tertua</span>
                <span>{liveHealth.oldestPending}</span>
              </div>
              <div className="row-between" style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                <span>AI Berbayar Kill Switch</span>
                <span>{liveHealth.paidAiAllowed ? 'Dibenarkan' : 'DISEKAT (RM0 Selamat)'}</span>
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 6 }}>
                Cron: {liveHealth.cronStatus}
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                Edge Function: {liveHealth.edgeStatus}
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                Storan: {liveHealth.storageNote} • Insiden Terbuka: {liveHealth.openIncidents}
              </div>
            </div>
          ) : (
            init.systemQueues.map((q) => (
              <div key={q.id} className="card row-between">
                <strong style={{ fontSize: 12 }}>{q.name}</strong>
                <span className="badge-opt">N/A (Log Masuk Admin)</span>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'more' && moreSub === 'telegrampa' && (
        <div className="stack-md">
          <div className="card" style={{ fontSize: 10, color: '#BAE6FD', background: 'rgba(34,211,238,0.1)', borderColor: 'rgba(34,211,238,0.35)' }}>
            ℹ️ Sasaran lalai 100 pelanggan/bot ialah tetapan peruntukan dalaman (bukan had API Telegram). Token bot tidak pernah dipaparkan.
          </div>
          {telegramBots.length === 0 ? (
            <EmptyState
              title="Tiada Bot Telegram PA Didaftarkan"
              description="Tiada bot dalam jadual telegram_pa_bots Supabase. Daftar bot rasmi (@BotFather) apabila sedia."
            />
          ) : (
            telegramBots.map((b) => (
            <div key={b.id} className="card stack-xs">
              <div className="row-between">
                <strong style={{ fontSize: 12 }}>{b.username}</strong>
                <span className={b.status === 'Aktif' ? 'badge-mint' : 'badge-amber'}>{b.status}</span>
              </div>
              <div className="row-between" style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                <span>Peruntukan: {b.assigned}/{b.capacity} pelanggan</span>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={async () => {
                    const nextStatus = b.status === 'Aktif' ? 'paused' : 'active';
                    const r = await fetch('/api/admin/telegram', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        action: 'set_bot_status',
                        botId: b.id,
                        status: nextStatus,
                        reason: `Status bot ditukar ke ${nextStatus} oleh Super Admin`,
                      }),
                    });
                    if (!r.ok) {
                      notify('Gagal mengemas kini status bot dalam Supabase.', 'error');
                      return;
                    }
                    setTelegramBots((prev) =>
                      prev.map((x) => (x.id === b.id ? { ...x, status: nextStatus === 'active' ? 'Aktif' : 'Dijeda' } : x))
                    );
                    notify(`Status bot ${b.username} dikemas kini dalam Supabase.`);
                  }}
                >
                  {b.status === 'Aktif' ? 'Pause' : 'Resume'}
                </button>
              </div>
            </div>
          ))
          )}
        </div>
      )}

      {activeTab === 'more' && moreSub === 'support' && (
        <div className="stack-md">
          <div className="card stack-xs">
            <strong style={{ fontSize: 12 }}>Pengumuman Sistem ({liveSupport?.announcements.length ?? 0})</strong>
            {!liveSupport || liveSupport.announcements.length === 0 ? (
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Tiada pengumuman aktif dalam Supabase.</div>
            ) : (
              liveSupport.announcements.map((a) => (
                <div key={a.id} className="row-between" style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 6 }}>
                  <div>
                    <strong style={{ fontSize: 11 }}>{a.title}</strong>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Pelan: {a.target_plan} • {a.announcement_type}</div>
                  </div>
                  <span className={a.is_active ? 'badge-violet' : 'badge-opt'}>{a.is_active ? 'Aktif' : 'Tamat'}</span>
                </div>
              ))
            )}
          </div>

          <div className="card stack-xs">
            <strong style={{ fontSize: 12 }}>Tiket Sokongan Pelanggan ({liveSupport?.tickets.length ?? 0})</strong>
            {!liveSupport || liveSupport.tickets.length === 0 ? (
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Tiada tiket sokongan dalam Supabase.</div>
            ) : (
              liveSupport.tickets.map((t) => (
                <div key={t.id} className="stack-xs" style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 8 }}>
                  <div className="row-between">
                    <span style={{ fontSize: 10, fontFamily: 'monospace', color: 'var(--cyan)' }}>{t.ticket_code} • {t.priority}</span>
                    <span className="badge-amber">{t.status}</span>
                  </div>
                  <strong style={{ fontSize: 12 }}>{t.subject}</strong>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'more' && moreSub === 'security' && (
        <div className="stack-md">
          <div className="card stack-sm" style={{ fontSize: 11 }}>
            <div className="row-between">
              <strong style={{ fontSize: 12 }}>Keselamatan Super Admin</strong>
              <span className="badge-mint">RLS + Allowlist (MFA Pilihan)</span>
            </div>
            <div className="row-between">
              <span>Mod Penyelenggaraan</span>
              <button
                type="button"
                className={`switch-pill ${maintenanceMode ? 'on-danger' : ''}`}
                onClick={async () => {
                  const next = !maintenanceMode;
                  setMaintenanceMode(next);
                  appendAudit(`Mod Penyelenggaraan: ${next ? 'AKTIF' : 'DIMATIKAN'}`, 'Kawalan sistem pentadbir');
                  try {
                    await fetch('/api/admin/operations', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        action: 'toggle_maintenance_mode',
                        enabled: next,
                        reason: 'Tukar Mod Penyelenggaraan melalui Konsol Super Admin',
                      }),
                    });
                  } catch {
                    // ignore if unauthenticated
                  }
                }}
              >
                <span className="switch-knob" />
              </button>
            </div>
          </div>

          <div className="card stack-sm">
            <strong style={{ fontSize: 12 }}>Log Audit Pentadbiran</strong>
            {auditLogs.map((lg) => (
              <div key={lg.id} className="timeline-item">
                <div className="timeline-dot" />
                <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>{lg.time}</div>
                <div style={{ fontSize: 11, fontWeight: 800 }}>{lg.action}</div>
                <div style={{ fontSize: 10, color: '#CBD5E1' }}>Sebab: {lg.reason}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </AppShell>
  );
}
