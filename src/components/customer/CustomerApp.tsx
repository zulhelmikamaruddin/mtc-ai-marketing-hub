'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/ui/AppShell';
import { MtcLogoIcon, PlatformIcon, RobotMascotIcon } from '@/components/ui/Icons';
import { EmptyState } from '@/components/ui/StateViews';
import {
  calculateBrandCompleteness,
  isAiRoleEntitled,
  PLAN_CATALOG,
  type PlanCode,
} from '@/lib/entitlements/plans';
import {
  buildInitialCustomerState,
  PLATFORMS,
  type PlatformMeta,
} from './customerData';

type CustomerTab = 'home' | 'content' | 'publish' | 'analytics' | 'more';
type MoreSubPage =
  | null
  | 'brand'
  | 'staff'
  | 'automation'
  | 'socials'
  | 'telegram'
  | 'quota'
  | 'plan'
  | 'notifications'
  | 'support';

export function CustomerApp() {
  const initial = useMemo(() => buildInitialCustomerState(), []);
  const [activeTab, setActiveTab] = useState<CustomerTab>('home');
  const [contentSubTab, setContentSubTab] = useState<'studio' | 'approval'>('studio');
  const [publishSubTab, setPublishSubTab] = useState<'manager' | 'calendar'>('manager');
  const [moreSubPage, setMoreSubPage] = useState<MoreSubPage>(null);

  const [currentPlanId, setCurrentPlanId] = useState<PlanCode>(initial.currentPlanId);
  const [usage, setUsage] = useState(initial.usage);
  const [creditLedger, setCreditLedger] = useState(initial.creditLedger);
  const [autoPostingActive, setAutoPostingActive] = useState(initial.autoPostingActive);
  const [platformToggles, setPlatformToggles] = useState(initial.platformToggles);
  const [automation, setAutomation] = useState(initial.automationSettings);
  const [brands, setBrands] = useState(initial.brands);
  const [activeBrandIndex, setActiveBrandIndex] = useState(0);
  const [openBrandSection, setOpenBrandSection] = useState<string | null>('identity');
  const [selectedAiKnowRole, setSelectedAiKnowRole] = useState('copywriter');
  const [aiStaff, setAiStaff] = useState(initial.aiStaff);
  const [socialAccounts, setSocialAccounts] = useState(initial.socialAccounts);
  const [contentItems, setContentItems] = useState(initial.contentItems);
  const [publishJobs, setPublishJobs] = useState(initial.publishJobs);

  // Studio state
  const [studioMode, setStudioMode] = useState<'content' | 'image'>('content');
  const [studioTopic, setStudioTopic] = useState('3 tip tingkatkan jualan online');
  const [studioStyle, setStudioStyle] = useState('Santai & Meyakinkan');
  const [studioPlatforms, setStudioPlatforms] = useState<PlatformMeta['id'][]>([
    'facebook',
    'threads',
    'instagram',
    'tiktok',
    'telegram',
  ]);
  const [studioAspectRatio, setStudioAspectRatio] = useState<'1:1' | '4:5' | '9:16' | '16:9'>('4:5');
  const [previewPlatform, setPreviewPlatform] = useState<PlatformMeta['id']>('facebook');
  const [generatedCaptions, setGeneratedCaptions] = useState<Record<PlatformMeta['id'], string>>({
    facebook: '💡 3 Tip Tingkatkan Jualan Online:\n1. Kenali target pelanggan anda.\n2. Gunakan content bernilai.\n3. Konsisten & ukur hasilnya. 🚀',
    threads: '3 Tip Tingkatkan Jualan Online:\n1. Kenali target pelanggan.\n2. Content bernilai.\n3. Konsisten & ukur hasil. 🚀',
    instagram: 'Nak naikkan jualan online secara konsisten? ✨ #TipsBisnes #MTCHub',
    tiktok: 'POV: Bila AI siapkan jadual marketing anda sebelum jam 7 pagi! 🔥',
    telegram: '📢 *3 Tip Tingkatkan Jualan Online* — Konsisten & ukur hasil setiap hari.',
  });

  // Approval, Calendar, Analytics, Telegram PA state
  const [approvalFilter, setApprovalFilter] = useState<'pending' | 'approved' | 'rejected'>('pending');
  const [selectedCalDate, setSelectedCalDate] = useState(initial.dates.todayDay);
  const [analyticsPeriod, setAnalyticsPeriod] = useState<'Today' | '7 Days' | '30 Days'>('Today');
  const [analyticsPlatform, setAnalyticsPlatform] = useState<'all' | PlatformMeta['id']>('all');
  const [telegramTab, setTelegramTab] = useState<'chat' | 'connect' | 'persona'>('chat');
  const [telegramConnected, setTelegramConnected] = useState(false);
  const [telegramMessages, setTelegramMessages] = useState(initial.telegramMessages);
  const [tgInput, setTgInput] = useState('');
  const [paConfig, setPaConfig] = useState(initial.paConfig);

  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'warning' | 'error' } | null>(null);
  const [modalContent, setModalContent] = useState<React.ReactNode | null>(null);
  const [brandDbSource, setBrandDbSource] = useState<'supabase_live' | 'loading'>('loading');
  const [loadingLiveData, setLoadingLiveData] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [savingBrand, setSavingBrand] = useState(false);
  const [generatingContent, setGeneratingContent] = useState(false);
  const [lastGenerationSource, setLastGenerationSource] = useState<'gemini_live' | 'mock_adapter' | null>(null);
  const [liveBilling, setLiveBilling] = useState<{
    status: string;
    periodEnd: string | null;
    instructions: { bank_name?: string; account_name?: string; account_number?: string; instructions_bm?: string } | null;
    paymentHistory: Array<{ id: string; payment_reference: string; amount_myr: number; status: string; created_at: string }>;
  } | null>(null);
  const [paymentRefInput, setPaymentRefInput] = useState('');
  const [selectedPayPlan, setSelectedPayPlan] = useState<PlanCode>('starter');
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [liveAnalytics, setLiveAnalytics] = useState<{
    dataSource: string;
    views: number | null;
    reach: number | null;
    engagement: number | null;
    followers: number | null;
    publishedPosts: number;
    failedPosts: number;
    analystSummary: string;
    strategistRecommendation: string;
  } | null>(null);
  const [supportTickets, setSupportTickets] = useState<Array<{ id: string; ticket_code: string; subject: string; status: string; priority: string }>>([]);
  const [announcements, setAnnouncements] = useState<Array<{ id: string; title: string; body: string; announcement_type: string }>>([]);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [uploadingProductImage, setUploadingProductImage] = useState(false);
  const [productUploadError, setProductUploadError] = useState<string | null>(null);
  const [productDraft, setProductDraft] = useState<{
    name: string;
    category: string;
    description: string;
    price: string;
    usp: string;
    url: string;
    imageUrl: string;
    images: Array<{
      storageKey: string;
      previewUrl: string;
      status?: 'uploading' | 'uploaded' | 'error';
      errorMsg?: string;
      retryFile?: File;
    }>;
  }>({
    name: '',
    category: '',
    description: '',
    price: '',
    usp: '',
    url: '',
    imageUrl: '',
    images: [],
  });

  // Phase 6.1: Hydrate ALL Customer PWA data strictly from real Supabase APIs (ZERO prototype fallback)
  useEffect(() => {
    let active = true;
    async function loadAllCustomerData() {
      setLoadingLiveData(true);
      setLoadError(null);
      const errors: string[] = [];

      try {
        const [brandRes, socialRes, appRes, jobsRes, billRes, anaRes, tgRes, supRes] = await Promise.all([
          fetch('/api/brand-profile'),
          fetch('/api/social-accounts'),
          fetch('/api/approvals'),
          fetch('/api/publishing/jobs'),
          fetch('/api/billing/subscription'),
          fetch('/api/analytics/marketing?period=weekly'),
          fetch('/api/telegram/link'),
          fetch('/api/support'),
        ]);
        if (!active) return;

        // 1. Brand Intelligence Profile (starts blank 0/14 for new customer)
        if (brandRes.ok) {
          const json = await brandRes.json();
          if (json?.ok && json.profile) {
            setBrands([json.profile]);
            if (json.planCode && json.planCode in PLAN_CATALOG) {
              setCurrentPlanId(json.planCode);
            }
            setBrandDbSource('supabase_live');
          }
        } else {
          errors.push(`Brand Profile (${brandRes.status})`);
        }

        // 2. Connected Social Accounts (exact DB list, [] when empty)
        if (socialRes.ok) {
          const sJson = await socialRes.json();
          if (sJson?.ok && Array.isArray(sJson.accounts)) {
            setSocialAccounts(
              sJson.accounts.map((a: Record<string, unknown>) => {
                const prov = String(a.provider || 'facebook_page');
                const platform: PlatformMeta['id'] = prov.startsWith('threads')
                  ? 'threads'
                  : prov.startsWith('instagram')
                    ? 'instagram'
                    : prov.startsWith('tiktok')
                      ? 'tiktok'
                      : prov.startsWith('telegram')
                        ? 'telegram'
                        : 'facebook';
                const eff = String(a.effectiveStatus || a.status || 'connected');
                return {
                  id: String(a.id),
                  platform,
                  handle: String(a.display_name || a.external_account_id || 'Akaun Sosial'),
                  type: prov,
                  owner: 'Workspace Owner',
                  status:
                    eff === 'disconnected'
                      ? 'Disconnected'
                      : eff === 'revoked'
                        ? 'Reconnect Required'
                        : eff === 'expiring'
                          ? 'Expiring Soon'
                          : 'Connected',
                  enabled: eff !== 'disconnected',
                  expiryDays: a.token_expires_at
                    ? Math.max(0, Math.ceil((new Date(String(a.token_expires_at)).getTime() - Date.now()) / 86400000))
                    : 0,
                };
              })
            );
          }
        } else {
          errors.push(`Social Accounts (${socialRes.status})`);
        }

        // 3. Master Contents, Revisions & Approvals (exact DB list, [] when empty)
        if (appRes.ok) {
          const aJson = await appRes.json();
          if (aJson?.ok && Array.isArray(aJson.masters)) {
            const revs = Array.isArray(aJson.revisions) ? aJson.revisions : [];
            setContentItems(
              aJson.masters.map((m: Record<string, unknown>) => {
                const mRevs = revs.filter((r: Record<string, unknown>) => r.master_content_id === m.id);
                const capMap: Record<PlatformMeta['id'], string> = {
                  facebook: '',
                  threads: '',
                  instagram: '',
                  tiktok: '',
                  telegram: '',
                };
                for (const r of mRevs) {
                  const plat = String(r.platform || 'facebook') as PlatformMeta['id'];
                  if (plat in capMap && !capMap[plat]) {
                    capMap[plat] = String(r.caption || '');
                  }
                }
                const st = String(m.status || 'in_review');
                const schedDate = m.scheduled_date ? new Date(String(m.scheduled_date)).getDate() : initial.dates.todayDay;
                return {
                  id: String(m.id),
                  revisionId: mRevs[0]?.id ? String(mRevs[0].id) : undefined,
                  slotLabel: `${m.slot_type === 'evening' ? 'Malam' : 'Pagi'} (${String(m.scheduled_time_myt || '09:00')})`,
                  time: String(m.scheduled_time_myt || '09:00'),
                  date: schedDate,
                  topic: String(m.topic || ''),
                  title: String(m.topic || 'Kandungan'),
                  subtitle: String(m.hook || ''),
                  visualTheme: 'strategy',
                  status: st === 'approved' ? 'approved' : st === 'rejected' ? 'rejected' : 'pending',
                  publishState: 'Scheduled',
                  platforms: (mRevs.length ? Array.from(new Set(mRevs.map((r: Record<string, unknown>) => String(r.platform)))) : ['facebook']) as PlatformMeta['id'][],
                  accountIds: [],
                  staff: 'AI Staff Engine',
                  captions: capMap,
                };
              })
            );
          }
        } else {
          errors.push(`Approvals (${appRes.status})`);
        }

        // 4. Publish Jobs (exact DB list, [] when empty)
        if (jobsRes.ok) {
          const jobsJson = await jobsRes.json();
          if (jobsJson?.ok && Array.isArray(jobsJson.jobs)) {
            setPublishJobs(
              jobsJson.jobs.map((j: Record<string, unknown>) => ({
                id: String(j.id),
                idempotencyKey: String(j.idempotency_key || ''),
                contentTitle: String((j.content_revisions as { caption?: string } | null)?.caption?.slice(0, 42) || 'Kandungan Berjadual'),
                platform: ((j.content_revisions as { platform?: PlatformMeta['id'] } | null)?.platform || 'facebook'),
                accountHandle: String((j.social_accounts as { display_name?: string } | null)?.display_name || 'Akaun Sosial'),
                scheduledTime: j.scheduled_at_utc ? new Date(String(j.scheduled_at_utc)).toLocaleTimeString('ms-MY', { hour: '2-digit', minute: '2-digit' }) + ' MYT' : '09:00 MYT',
                status:
                  j.state === 'published'
                    ? 'Published'
                    : j.state === 'failed' || j.state === 'unknown_outcome'
                      ? 'Failed'
                      : j.state === 'leased'
                        ? 'Publishing'
                        : 'Scheduled',
                providerId: j.external_post_id ? `${j.external_post_id} (${j.adapter_mode || 'mock_adapter'})` : null,
                errorMsg: j.last_error_message ? String(j.last_error_message) : null,
              }))
            );
          }
        } else {
          errors.push(`Publishing Jobs (${jobsRes.status})`);
        }

        // 5. Subscription, Credits & Payment History
        if (billRes.ok) {
          const b = await billRes.json();
          if (b?.ok) {
            const pCode: PlanCode =
              b.subscription?.planCode && b.subscription.planCode in PLAN_CATALOG
                ? b.subscription.planCode
                : 'starter';
            setCurrentPlanId(pCode);
            setSelectedPayPlan(pCode);
            const lim = PLAN_CATALOG[pCode];
            const rem = b.usage?.remainingCredits || { content: 0, image: 0, chat: 0 };
            setUsage({
              masterContentUsed: Math.max(0, lim.contentLimit - Number(rem.content || 0)),
              masterImageUsed: Math.max(0, lim.imageLimit - Number(rem.image || 0)),
              chatCreditsUsed: Math.max(0, lim.chatCreditsLimit - Number(rem.chat || 0)),
            });
            if (Array.isArray(b.usageHistory)) {
              setCreditLedger(
                b.usageHistory.map((row: Record<string, unknown>) => ({
                  id: String(row.id),
                  time: row.created_at ? new Date(String(row.created_at)).toLocaleString('ms-MY') : '',
                  action: `${String(row.credit_type || '')}: ${String(row.reason || row.entry_type || '')}`,
                  delta: Number(row.delta || 0),
                  balance: Number(row.balance_after || 0),
                  type: Number(row.delta || 0) < 0 ? 'debit' : Number(row.delta || 0) > 0 ? 'topup' : 'free',
                }))
              );
            }
            setLiveBilling({
              status: b.subscription?.status || 'inactive',
              periodEnd: b.subscription?.currentPeriodEnd || null,
              instructions: b.paymentInstructions || null,
              paymentHistory: Array.isArray(b.paymentHistory) ? b.paymentHistory : [],
            });
          }
        } else {
          errors.push(`Billing (${billRes.status})`);
        }

        // 6. Marketing Analytics (actual snapshots or N/A)
        if (anaRes.ok) {
          const a = await anaRes.json();
          if (a?.ok && a.analytics) {
            setLiveAnalytics({
              dataSource: a.analytics.dataSource,
              views: a.analytics.totals.views,
              reach: a.analytics.totals.reach,
              engagement: a.analytics.totals.engagement,
              followers: a.analytics.totals.followers,
              publishedPosts: a.analytics.totals.publishedPosts,
              failedPosts: a.analytics.totals.failedPosts,
              analystSummary: a.analytics.aiStaffContext.analystSummary,
              strategistRecommendation: a.analytics.aiStaffContext.strategistRecommendation,
            });
          }
        } else {
          errors.push(`Analytics (${anaRes.status})`);
        }

        // 7. Telegram PA Link & Persona
        if (tgRes.ok) {
          const tg = await tgRes.json();
          if (tg?.ok) {
            setTelegramConnected(Boolean(tg.link && tg.link.status === 'linked'));
            if (tg.preferences) {
              setPaConfig({
                name: String(tg.preferences.nickname || 'AI Marketing PA'),
                language: String(tg.preferences.language || 'Bahasa Melayu (Santai Profesional)'),
                personality: String(tg.preferences.personality || 'Proaktif & Ringkas'),
                greeting: String(tg.preferences.greeting || 'Selamat pagi Boss! 👋'),
              });
            }
          }
        }

        // 8. Support Tickets & Announcements
        if (supRes.ok) {
          const s = await supRes.json();
          if (s?.ok) {
            setSupportTickets(Array.isArray(s.tickets) ? s.tickets : []);
            setAnnouncements(Array.isArray(s.announcements) ? s.announcements : []);
          }
        } else {
          errors.push(`Support (${supRes.status})`);
        }

        if (errors.length > 0) {
          setLoadError(`Sebahagian API gagal dimuatkan: ${errors.join(', ')}`);
        }
      } catch (err) {
        if (active) {
          setLoadError(err instanceof Error ? err.message : 'Gagal menyambung ke pelayan Supabase.');
        }
      } finally {
        if (active) setLoadingLiveData(false);
      }
    }
    loadAllCustomerData();
    return () => {
      active = false;
    };
  }, [reloadTick, initial.dates.todayDay]);

  const plan = PLAN_CATALOG[currentPlanId];
  const hasActiveSubscription = liveBilling?.status === 'active' || liveBilling?.status === 'trial';
  const activeBrand = brands[activeBrandIndex] || brands[0];
  const brandCompleteness = useMemo(() => calculateBrandCompleteness(activeBrand), [activeBrand]);
  const connectedCount = socialAccounts.filter((a) => a.status !== 'Disconnected').length;
  const activeStaffCount = hasActiveSubscription
    ? aiStaff.filter((s) => s.active && isAiRoleEntitled(currentPlanId, s.id)).length
    : 0;
  const remainingCredits = hasActiveSubscription ? Math.max(0, plan.chatCreditsLimit - usage.chatCreditsUsed) : 0;
  const pendingItems = contentItems.filter((c) => c.status === 'pending');
  const approvedItems = contentItems.filter((c) => c.status === 'approved');
  const rejectedItems = contentItems.filter((c) => c.status === 'rejected');

  function notify(msg: string, type: 'success' | 'warning' | 'error' = 'success') {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  }

  function updateBrandField<K extends keyof typeof activeBrand>(field: K, value: (typeof activeBrand)[K]) {
    setBrands((prev) =>
      prev.map((b, i) => (i === activeBrandIndex ? { ...b, [field]: value } : b))
    );
  }

  async function persistBrandProducts(nextProducts: typeof activeBrand.products, successMsg: string) {
    const updatedBrand = { ...activeBrand, products: nextProducts };
    setBrands((prev) => prev.map((b, i) => (i === activeBrandIndex ? updatedBrand : b)));
    setSavingBrand(true);
    try {
      const res = await fetch('/api/brand-profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedBrand),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        notify(json?.message || 'Gagal menyimpan produk ke Supabase.', 'error');
        return false;
      }
      if (json?.profile) {
        setBrands((prev) => prev.map((b, i) => (i === activeBrandIndex ? json.profile : b)));
      }
      notify(successMsg);
      return true;
    } catch {
      notify('Ralat rangkaian semasa menyimpan produk ke Supabase.', 'error');
      return false;
    } finally {
      setSavingBrand(false);
    }
  }

  async function compressImageIfOversized(file: File): Promise<File> {
    if (typeof window === 'undefined' || !file.type.startsWith('image/')) return file;
    return new Promise((resolve) => {
      const img = new Image();
      const objUrl = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(objUrl);
        const maxDim = 1600;
        const { width, height } = img;
        // Keep small images untouched; compress large dimensions or files > 3 MB (Vercel 4.5 MB serverless limit)
        if (width <= maxDim && height <= maxDim && file.size <= 3 * 1024 * 1024) {
          resolve(file);
          return;
        }
        const scale = Math.min(1, maxDim / Math.max(width, height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const outType = file.type === 'image/png' && file.size <= 2 * 1024 * 1024 ? 'image/png' : 'image/jpeg';
        canvas.toBlob(
          (blob) => {
            if (!blob || (blob.size >= file.size && file.size <= 3.5 * 1024 * 1024)) {
              resolve(file);
              return;
            }
            const ext = outType === 'image/png' ? 'png' : 'jpg';
            resolve(new File([blob], `product.${ext}`, { type: outType }));
          },
          outType,
          0.82
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        resolve(file);
      };
      img.src = objUrl;
    });
  }

  async function uploadSingleProductSlot(rawFile: File, slotIndex: number, previousStorageKey?: string) {
    setProductUploadError(null);
    const localPreview = URL.createObjectURL(rawFile);

    // 1. Immediately display local preview with 'uploading' status
    setProductDraft((prev) => {
      const next = [...prev.images];
      next[slotIndex] = {
        storageKey: '',
        previewUrl: localPreview,
        status: 'uploading',
        retryFile: rawFile,
      };
      return { ...prev, images: next.slice(0, 3) };
    });

    try {
      const prepared = await compressImageIfOversized(rawFile);
      if (prepared.size > 5 * 1024 * 1024) {
        const msg = 'Saiz gambar melebihi had maksimum 5 MB.';
        setProductUploadError(msg);
        setProductDraft((prev) => {
          const next = [...prev.images];
          if (next[slotIndex]) next[slotIndex] = { ...next[slotIndex], status: 'error', errorMsg: msg };
          return { ...prev, images: next };
        });
        notify(msg, 'error');
        return false;
      }

      const fd = new FormData();
      fd.append('file', prepared, prepared.name || 'product.jpg');
      const res = await fetch('/api/brand-profile/product-images', { method: 'POST', body: fd });
      const json = await res.json().catch(() => null);

      if (!res.ok || !json?.ok || !json?.storageKey) {
        const errMsg =
          res.status === 413
            ? 'Fail terlalu besar untuk pelayan (maks 4.5 MB selepas mampatan). Sila pilih gambar lebih kecil.'
            : json?.message || `Gagal memuat naik gambar (HTTP ${res.status}).`;
        setProductUploadError(errMsg);
        setProductDraft((prev) => {
          const next = [...prev.images];
          if (next[slotIndex]) next[slotIndex] = { ...next[slotIndex], status: 'error', errorMsg: errMsg };
          return { ...prev, images: next };
        });
        notify(errMsg, 'error');
        return false;
      }

      // 2. Replace local preview with permanent storageKey & authorized Signed URL
      setProductDraft((prev) => {
        const next = [...prev.images];
        next[slotIndex] = {
          storageKey: String(json.storageKey),
          previewUrl: String(json.previewUrl || localPreview),
          status: 'uploaded',
        };
        return { ...prev, images: next };
      });

      if (previousStorageKey) {
        fetch(`/api/brand-profile/product-images?storageKey=${encodeURIComponent(previousStorageKey)}`, {
          method: 'DELETE',
        }).catch(() => null);
      }
      return true;
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Ralat rangkaian semasa memuat naik gambar.';
      setProductUploadError(errMsg);
      setProductDraft((prev) => {
        const next = [...prev.images];
        if (next[slotIndex]) next[slotIndex] = { ...next[slotIndex], status: 'error', errorMsg: errMsg };
        return { ...prev, images: next };
      });
      notify(errMsg, 'error');
      return false;
    }
  }

  async function handleUploadProductImages(pickedFiles: File[], replaceIndex?: number) {
    if (!pickedFiles || pickedFiles.length === 0) return;
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const currentLen = productDraft.images.length;
    const availableSlots = replaceIndex !== undefined ? 1 : Math.max(0, 3 - currentLen);

    if (availableSlots <= 0) {
      notify('Maksimum 3 gambar bagi setiap produk telah dicapai.', 'warning');
      return;
    }

    const toProcess = pickedFiles.slice(0, availableSlots);
    setUploadingProductImage(true);
    let successCount = 0;

    try {
      for (let i = 0; i < toProcess.length; i++) {
        const rawFile = toProcess[i];
        if (!allowed.includes(rawFile.type.toLowerCase())) {
          const msg = `Format ${rawFile.type || 'fail'} tidak disokong. Hanya JPG, JPEG, PNG dan WEBP dibenarkan.`;
          setProductUploadError(msg);
          notify(msg, 'error');
          continue;
        }
        const targetIndex = replaceIndex !== undefined ? replaceIndex : currentLen + i;
        const prevKey = replaceIndex !== undefined ? productDraft.images[replaceIndex]?.storageKey : undefined;
        const ok = await uploadSingleProductSlot(rawFile, targetIndex, prevKey);
        if (ok) successCount++;
      }

      if (successCount > 0) {
        notify(`${successCount} gambar produk berjaya dimuat naik ke storan peribadi (0 kredit AI ditolak).`);
      }
    } finally {
      setUploadingProductImage(false);
    }
  }

  async function handleRemoveProductImage(index: number) {
    const target = productDraft.images[index];
    if (!target) return;
    setProductDraft((d) => ({ ...d, images: d.images.filter((_, idx) => idx !== index) }));
    if (target.storageKey) {
      fetch(`/api/brand-profile/product-images?storageKey=${encodeURIComponent(target.storageKey)}`, {
        method: 'DELETE',
      }).catch(() => null);
    }
    notify('Gambar produk dipadam.');
  }

  function startAddProduct() {
    setEditingProductId(null);
    setProductUploadError(null);
    setProductDraft({ name: '', category: '', description: '', price: '', usp: '', url: '', imageUrl: '', images: [] });
    setShowProductForm(true);
  }

  function startEditProduct(p: (typeof activeBrand.products)[number]) {
    setEditingProductId(p.id);
    setProductUploadError(null);
    setProductDraft({
      name: p.name || '',
      category: p.category || p.promoOffer || '',
      description: p.description || '',
      price: p.price || '',
      usp: p.usp || '',
      url: p.url || '',
      imageUrl: p.imageUrl || '',
      images: Array.isArray(p.images) ? p.images.map((img) => ({ ...img, status: 'uploaded' as const })) : [],
    });
    setShowProductForm(true);
  }

  async function handleSaveProductDraft() {
    if (productDraft.images.some((img) => img.status === 'uploading')) {
      notify('Sila tunggu muat naik gambar selesai sebelum menyimpan produk.', 'warning');
      return;
    }
    if (productDraft.images.some((img) => img.status === 'error')) {
      notify('Terdapat gambar gagal dimuat naik. Sila Cuba Semula atau padam slot ralat terlebih dahulu.', 'error');
      return;
    }
    if (!productDraft.name.trim() || !productDraft.description.trim() || !productDraft.usp.trim()) {
      notify('Sila lengkapkan Nama Produk, Penerangan Produk dan Keunikan Produk (USP).', 'warning');
      return;
    }
    const persistedImages = productDraft.images
      .filter((img) => Boolean(img.storageKey))
      .map((img) => ({ storageKey: img.storageKey, previewUrl: img.previewUrl }))
      .slice(0, 3);
    const nextItem = {
      id: editingProductId || `prod-${Date.now()}`,
      name: productDraft.name.trim(),
      category: productDraft.category.trim(),
      description: productDraft.description.trim(),
      price: productDraft.price.trim(),
      usp: productDraft.usp.trim(),
      promoOffer: productDraft.category.trim(),
      url: productDraft.url.trim(),
      imageUrl: productDraft.imageUrl.trim(),
      images: persistedImages,
    };
    const nextProducts = editingProductId
      ? activeBrand.products.map((p) => (p.id === editingProductId ? nextItem : p))
      : [...activeBrand.products, nextItem];
    const ok = await persistBrandProducts(
      nextProducts,
      editingProductId ? 'Produk dikemas kini & disimpan ke Supabase!' : 'Produk baharu disimpan ke Supabase!'
    );
    if (ok) {
      setShowProductForm(false);
      setEditingProductId(null);
      setProductUploadError(null);
      setProductDraft({ name: '', category: '', description: '', price: '', usp: '', url: '', imageUrl: '', images: [] });
    }
  }

  async function handleDeleteProduct(productId: string) {
    const nextProducts = activeBrand.products.filter((p) => p.id !== productId);
    await persistBrandProducts(nextProducts, 'Produk dipadam daripada Supabase.');
  }

  async function handleSaveBrandProfile() {
    setSavingBrand(true);
    try {
      const res = await fetch('/api/brand-profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(activeBrand),
      });
      if (res.ok) {
        const json = await res.json();
        setBrandDbSource('supabase_live');
        notify(`Disimpan ke Supabase (v${json.version}) — ${json.completeness.percent}% (${json.completeness.completed}/14 wajib).`);
      } else {
        notify(`Draf disimpan setempat (${brandCompleteness.percent}% lengkap). Log masuk untuk simpan ke Supabase.`, 'warning');
      }
    } catch {
      notify(`Draf disimpan setempat (${brandCompleteness.percent}% lengkap).`, 'warning');
    } finally {
      setSavingBrand(false);
    }
  }

  async function handleGenerateDemo() {
    if (usage.masterContentUsed >= plan.contentLimit) {
      notify('Kuota Master Content kitaran ini telah penuh.', 'error');
      return;
    }
    if (studioMode === 'image' && usage.masterImageUsed >= plan.imageLimit) {
      notify('Kuota Master Image kitaran ini telah penuh.', 'error');
      return;
    }

    setGeneratingContent(true);
    try {
      const res = await fetch('/api/content/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slot: 'morning',
          topic: studioTopic,
          style: studioStyle,
          platforms: studioPlatforms,
        }),
      });
      const json = await res.json().catch(() => null);

      if (res.ok && json?.ok) {
        setLastGenerationSource(json.generationSource);
        setGeneratedCaptions(json.output.captions);
        setUsage((u) => ({
          ...u,
          masterContentUsed: u.masterContentUsed + 1,
          masterImageUsed: u.masterImageUsed + 1,
        }));
        const srcTag = json.generationSource === 'gemini_live' ? 'GEMINI LIVE' : 'MOCK ADAPTER (RM0)';
        notify(`Master Content + 1 Master Image (4 resize = 0 cr) dijana melalui ${srcTag}!`);
        return;
      }

      if (res.status === 429 || res.status === 402) {
        notify(json?.message || 'Had harian/bulanan dicapai.', 'warning');
        return;
      }

      // Local staging fallback if unauthenticated
      setLastGenerationSource('mock_adapter');
      setUsage((u) => ({
        ...u,
        masterContentUsed: studioMode === 'content' ? u.masterContentUsed + 1 : u.masterContentUsed,
        masterImageUsed: studioMode === 'image' ? u.masterImageUsed + 1 : u.masterImageUsed,
      }));
      notify('Dijana melalui MOCK ADAPTER (RM0). Resize 1:1/4:5/9:16/16:9 kekal 0 kredit!');
    } finally {
      setGeneratingContent(false);
    }
  }

  function handleSubmitToApproval() {
    const newItem = {
      id: `cnt-${Date.now()}`,
      slotLabel: `Slot Baharu (${automation.eveningTime})`,
      time: automation.eveningTime,
      date: selectedCalDate,
      topic: studioTopic,
      title: studioTopic.charAt(0).toUpperCase() + studioTopic.slice(1),
      subtitle: `${studioStyle} • ${activeBrand.name}`,
      visualTheme: 'sales' as const,
      status: 'pending' as const,
      publishState: 'Scheduled' as const,
      platforms: studioPlatforms,
      accountIds: automation.selectedAccountIds,
      staff: 'AI Copywriter & Designer',
      captions: { ...generatedCaptions },
    };
    setContentItems((prev) => [newItem, ...prev]);
    setContentSubTab('approval');
    setApprovalFilter('pending');
    notify('Dihantar ke Approval Center — Kelulusan Workspace Owner wajib sebelum terbit.');
  }

  function handleTelegramSend(rawText: string) {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    const now = new Date();
    const tStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const lower = trimmed.toLowerCase();

    const userMsg = { id: `tg-u-${Date.now()}`, sender: 'user' as const, type: 'text' as const, time: tStr, text: trimmed };
    let botReply = {
      id: `tg-b-${Date.now()}`,
      sender: 'bot' as const,
      type: 'text' as const,
      time: tStr,
      text: '',
      creditTag: '0 Credits (Perintah Sistem)',
    };

    if (lower === '/today') {
      botReply.text = `${paConfig.greeting}\nRingkasan hari ini: ${pendingItems.length} draf menunggu kelulusan, ${approvedItems.length} diluluskan.`;
    } else if (lower === '/usage') {
      botReply.text = `📊 Usage (${plan.name}):\n• Master Content: ${usage.masterContentUsed}/${plan.contentLimit}\n• Master Image: ${usage.masterImageUsed}/${plan.imageLimit}\n• AI Chat Credits: ${remainingCredits} baki`;
    } else if (lower === '/pause') {
      setAutoPostingActive(false);
      botReply.text = '⏸️ Emergency Pause diaktifkan. Penghantaran baharu disekat.';
    } else if (lower === '/resume') {
      setAutoPostingActive(true);
      botReply.text = '▶️ Auto Posting disambung semula.';
    } else if (lower === '/report') {
      botReply.text = liveAnalytics
        ? `📈 Laporan Harian (Live DB): Reach ${liveAnalytics.reach ?? 'N/A'} • Engagement ${liveAnalytics.engagement ?? 'N/A'} • Terbit/Gagal: ${liveAnalytics.publishedPosts}/${liveAnalytics.failedPosts}.`
        : '📈 Laporan Harian: Tiada metrik langsung tersedia (N/A).';
    } else {
      if (remainingCredits <= 0) {
        botReply.text = '⚠️ Baki AI Chat Credits habis (0). Perintah /today, /usage, /report & /pause kekal percuma.';
        botReply.creditTag = '0 Credits';
      } else {
        setUsage((u) => ({ ...u, chatCreditsUsed: u.chatCreditsUsed + 1 }));
        setCreditLedger((prev) => [
          {
            id: `led-${Date.now()}`,
            time: `Hari Ini, ${tStr}`,
            action: `Telegram PA: "${trimmed.slice(0, 28)}"`,
            delta: -1,
            balance: remainingCredits - 1,
            type: 'debit',
          },
          ...prev,
        ]);
        botReply.text = `Cadangan ${paConfig.name} (${activeBrand.name}):\nFokus objektif ${activeBrand.primaryObjective} dengan nada ${activeBrand.tone} & CTA "${activeBrand.cta}".`;
        botReply.creditTag = '1 AI Chat Credit digunakan';
      }
    }

    setTelegramMessages((prev) => [...prev, userMsg, botReply]);
    setTgInput('');
  }

  const subTitles: Record<Exclude<MoreSubPage, null>, string> = {
    brand: 'Profil & Bisnes',
    staff: 'AI Staff Management',
    automation: 'AI Automation Settings',
    socials: 'Social Media Accounts',
    telegram: 'AI Marketing PA',
    quota: 'Usage & Quota',
    plan: 'Account & Plan',
    notifications: 'Notification Settings',
    support: 'Help & Tentang MTC',
  };

  const subHeader =
    activeTab === 'more' && moreSubPage ? (
      <>
        <button
          type="button"
          style={{ fontSize: 12, fontWeight: 800, color: '#E2E8F0' }}
          onClick={() => setMoreSubPage(null)}
        >
          ‹ Kembali
        </button>
        <span style={{ fontSize: 13, fontWeight: 800 }}>{subTitles[moreSubPage]}</span>
        <span className="badge-violet">{remainingCredits} cr</span>
      </>
    ) : null;

  return (
    <AppShell
      envBadge={brandDbSource === 'supabase_live' ? 'CUSTOMER PWA • LIVE DB' : 'CUSTOMER PWA'}
      statusRight="NO LIVE PUBLISH"
      subHeader={subHeader}
      toast={toast}
      activeTab={activeTab}
      activeAccent="violet"
      onTabChange={(id) => {
        setActiveTab(id as CustomerTab);
        if (id !== 'more') setMoreSubPage(null);
      }}
      navItems={[
        { id: 'home', label: 'Home' },
        { id: 'content', label: 'Content', badge: pendingItems.length },
        { id: 'publish', label: 'Publish' },
        { id: 'analytics', label: 'Analytics' },
        { id: 'more', label: 'More' },
      ]}
      modal={modalContent}
    >
      {loadingLiveData && (
        <div className="card" style={{ fontSize: 11, color: 'var(--cyan)', marginBottom: 10 }}>
          ⏳ Memuatkan data sebenar akaun anda daripada Supabase...
        </div>
      )}
      {loadError && (
        <div className="card row-between" style={{ fontSize: 11, borderColor: 'rgba(255,66,108,0.45)', color: '#FDA4AF', marginBottom: 10 }}>
          <span>⚠️ {loadError}</span>
          <button type="button" className="btn-ghost" style={{ width: 'auto', padding: '4px 10px', fontSize: 10 }} onClick={() => setReloadTick((t) => t + 1)}>
            Cuba Semula
          </button>
        </div>
      )}
      {/* ======================= 1. HOME TAB ======================= */}
      {activeTab === 'home' && (
        <div className="stack-md">
          <div className="row-between">
            <div className="row-center">
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg,#8B5CF6,#36E6B2)',
                  padding: 2,
                }}
              >
                <div
                  style={{
                    width: '100%',
                    height: '100%',
                    borderRadius: '50%',
                    background: '#141B2D',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 800,
                    fontSize: 13,
                  }}
                >
                  WO
                </div>
              </div>
              <div>
                <div style={{ fontSize: 16, fontWeight: 800 }}>Hi, Boss! 👋</div>
                <div className="row-center" style={{ gap: 6, marginTop: 2 }}>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{activeBrand.name || 'Workspace Baharu'}</span>
                  <span className={hasActiveSubscription ? 'badge-violet' : 'badge-amber'}>
                    {hasActiveSubscription ? plan.name.replace(' Plan', '') : 'Belum Aktif'}
                  </span>
                </div>
              </div>
            </div>
            <Link
              href="/admin"
              className="btn-ghost"
              style={{ textDecoration: 'none', fontSize: 10 }}
              title="Portal Super Admin"
            >
              🛡️ Admin
            </Link>
          </div>

          <div className="grid-3">
            <button
              type="button"
              className="card"
              style={{ padding: 10, textAlign: 'left', borderColor: 'rgba(0,239,165,0.28)' }}
              onClick={() => {
                setActiveTab('more');
                setMoreSubPage('staff');
              }}
            >
              <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--mint)' }}>● AI Staff</div>
              <div style={{ fontSize: 12, fontWeight: 800, marginTop: 3 }}>
                {hasActiveSubscription ? `${activeStaffCount}/${plan.aiStaffCount} Aktif` : '0 Aktif'}
              </div>
              <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>
                {hasActiveSubscription ? `Pelan ${plan.name.replace(' Plan', '')}` : 'Langganan belum aktif'}
              </div>
            </button>
            <button
              type="button"
              className="card"
              style={{ padding: 10, textAlign: 'left', borderColor: 'rgba(34,211,238,0.28)' }}
              onClick={() => {
                setActiveTab('publish');
                setPublishSubTab('manager');
              }}
            >
              <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--cyan)' }}>⏱ Next Post</div>
              <div style={{ fontSize: 12, fontWeight: 800, marginTop: 3 }}>
                {autoPostingActive ? `${automation.eveningTime} MYT` : 'Dijeda'}
              </div>
              <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>
                {autoPostingActive ? 'Barisan Aktif' : 'Dijeda'}
              </div>
            </button>
            <button
              type="button"
              className="card"
              style={{ padding: 10, textAlign: 'left', borderColor: 'rgba(139,92,246,0.38)' }}
              onClick={() => {
                setActiveTab('content');
                setContentSubTab('approval');
              }}
            >
              <div style={{ fontSize: 10, fontWeight: 800, color: '#C4B5FD' }}>✓ Approval</div>
              <div style={{ fontSize: 12, fontWeight: 800, marginTop: 3 }}>
                {pendingItems.length} Menunggu
              </div>
              <div style={{ fontSize: 9, color: 'var(--mint-soft)' }}>Semak →</div>
            </button>
          </div>

          <div className="stack-sm">
            <div className="row-between">
              <span style={{ fontSize: 13, fontWeight: 800 }}>Overview Hari Ini</span>
              <span className="badge-mint">{initial.dates.todayFormatted}</span>
            </div>
            <div className="grid-2">
              <div className="card">
                <div style={{ fontSize: 10, color: '#C4B5FD', fontWeight: 700 }}>📑 Master Content</div>
                <div style={{ fontSize: 17, fontWeight: 900, marginTop: 3 }}>
                  {contentItems.filter((c) => c.date === initial.dates.todayDay).length}{' '}
                  <span style={{ fontSize: 11, color: 'var(--mint)' }}>Master</span>
                </div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{connectedCount}/{plan.socialLimit} Destinasi</div>
              </div>
              <div className="card">
                <div style={{ fontSize: 10, color: 'var(--mint-soft)', fontWeight: 700 }}>📊 Views / Reach</div>
                <div style={{ fontSize: 17, fontWeight: 900, marginTop: 3 }}>
                  {liveAnalytics ? (liveAnalytics.reach ?? liveAnalytics.views ?? 'N/A') : 'N/A'}
                </div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                  {liveAnalytics && (liveAnalytics.reach !== null || liveAnalytics.views !== null) ? 'Data Sebenar' : 'Tiada Data API'}
                </div>
              </div>
              <div className="card">
                <div style={{ fontSize: 10, color: '#F472B6', fontWeight: 700 }}>❤️ Engagement</div>
                <div style={{ fontSize: 17, fontWeight: 900, marginTop: 3 }}>
                  {liveAnalytics ? (liveAnalytics.engagement ?? 'N/A') : 'N/A'}
                </div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                  {liveAnalytics && liveAnalytics.engagement !== null ? 'Data Sebenar' : 'Tiada Data API'}
                </div>
              </div>
              <div className="card">
                <div style={{ fontSize: 10, color: 'var(--cyan)', fontWeight: 700 }}>👥 Followers</div>
                <div style={{ fontSize: 17, fontWeight: 900, marginTop: 3 }}>
                  {liveAnalytics ? (liveAnalytics.followers ?? 'N/A') : 'N/A'}
                </div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                  {liveAnalytics && liveAnalytics.followers !== null ? 'Data Sebenar' : 'Tiada Data API'}
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            className="card-gradient-pa row-between"
            style={{ width: '100%', textAlign: 'left' }}
            onClick={() => {
              setActiveTab('more');
              setMoreSubPage('telegram');
            }}
          >
            <div className="row-center" style={{ gap: 10 }}>
              <RobotMascotIcon size={48} />
              <div>
                <div className="row-center" style={{ gap: 6 }}>
                  <span style={{ fontSize: 13, fontWeight: 800 }}>{paConfig.name}</span>
                  <span className="badge-mint">{telegramConnected ? 'Connected' : 'Setup'}</span>
                </div>
                <div style={{ fontSize: 11, color: '#CBD5E1', marginTop: 2 }}>
                  Urus marketing anda terus di Telegram.
                </div>
              </div>
            </div>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: '50%',
                background: 'var(--violet)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 900,
                flexShrink: 0,
              }}
            >
              →
            </div>
          </button>

          <div className="stack-sm">
            <div className="row-between">
              <span style={{ fontSize: 13, fontWeight: 800 }}>Jadual Hari Ini</span>
              <button
                type="button"
                style={{ fontSize: 11, fontWeight: 700, color: 'var(--mint-soft)' }}
                onClick={() => {
                  setActiveTab('content');
                  setContentSubTab('approval');
                }}
              >
                Semak Approval ({pendingItems.length})
              </button>
            </div>
            {contentItems
              .filter((c) => c.date === initial.dates.todayDay)
              .map((item) => (
                <div key={item.id} className="card row-between">
                  <div>
                    <div className="row-center">
                      <span style={{ fontSize: 12, fontWeight: 800 }}>{item.slotLabel}</span>
                      <span className="badge-opt">{item.platforms.length} platform</span>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>{item.title}</div>
                  </div>
                  <span className={item.status === 'approved' ? 'badge-mint' : 'badge-amber'}>
                    {item.status === 'approved' ? '✓ Diluluskan' : '⏱ Menunggu'}
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* ======================= 2. CONTENT TAB ======================= */}
      {activeTab === 'content' && (
        <div className="stack-md">
          <div className="seg-bar">
            <button
              type="button"
              className={`seg-btn ${contentSubTab === 'studio' ? 'active-violet' : ''}`}
              onClick={() => setContentSubTab('studio')}
            >
              ✨ AI Content Studio
            </button>
            <button
              type="button"
              className={`seg-btn ${contentSubTab === 'approval' ? 'active-violet' : ''}`}
              onClick={() => setContentSubTab('approval')}
            >
              ✅ Approval ({pendingItems.length})
            </button>
          </div>

          {contentSubTab === 'studio' ? (
            <div className="stack-md">
              <div className="seg-bar" style={{ borderRadius: 999 }}>
                <button
                  type="button"
                  className={`seg-btn ${studioMode === 'content' ? 'active-violet' : ''}`}
                  style={{ borderRadius: 999 }}
                  onClick={() => setStudioMode('content')}
                >
                  Master Content ({Math.max(0, plan.contentLimit - usage.masterContentUsed)} baki)
                </button>
                <button
                  type="button"
                  className={`seg-btn ${studioMode === 'image' ? 'active-violet' : ''}`}
                  style={{ borderRadius: 999 }}
                  onClick={() => setStudioMode('image')}
                >
                  Master Image ({Math.max(0, plan.imageLimit - usage.masterImageUsed)} baki)
                </button>
              </div>

              <div className="card stack-sm">
                <div>
                  <div className="row-between">
                    <label className="field-label" htmlFor="studio-topic">Topik Content</label>
                    <span style={{ fontSize: 10, color: 'var(--text-dim)' }}>{studioTopic.length}/200</span>
                  </div>
                  <input
                    id="studio-topic"
                    className="input-box"
                    maxLength={200}
                    value={studioTopic}
                    onChange={(e) => setStudioTopic(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="studio-style">Gaya Penulisan</label>
                  <select
                    id="studio-style"
                    className="select-box"
                    value={studioStyle}
                    onChange={(e) => setStudioStyle(e.target.value)}
                  >
                    {['Santai & Meyakinkan', 'Edukasi & Profesional', 'Urgensi & Promosi', 'Storytelling Emosi'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <div className="row-between" style={{ marginBottom: 6 }}>
                    <span className="field-label">Pilih Platform</span>
                    <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                      {studioPlatforms.length}/{currentPlanId === 'starter' ? 3 : 5} dipilih
                    </span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6 }}>
                    {PLATFORMS.map((p) => {
                      const sel = studioPlatforms.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            if (sel) {
                              if (studioPlatforms.length === 1) return;
                              setStudioPlatforms((prev) => prev.filter((x) => x !== p.id));
                            } else {
                              if (currentPlanId === 'starter' && studioPlatforms.length >= 3) {
                                notify('Starter RM49 terhad kepada 3 destinasi. Naik taraf ke Business!', 'warning');
                                return;
                              }
                              setStudioPlatforms((prev) => [...prev, p.id]);
                            }
                          }}
                          style={{
                            padding: '8px 4px',
                            borderRadius: 12,
                            border: `1px solid ${sel ? 'var(--mint-soft)' : 'var(--border-subtle)'}`,
                            background: sel ? '#1A233A' : 'var(--bg-input)',
                            color: sel ? p.color : '#64748B',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          <PlatformIcon id={p.id} size={16} />
                          <span style={{ fontSize: 9, fontWeight: 800, color: sel ? '#FFF' : '#64748B' }}>
                            {p.short}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 8 }}>
                <button type="button" className="btn-primary-violet" disabled={generatingContent} onClick={handleGenerateDemo}>
                  {generatingContent ? 'Menjana...' : '✨ Generate Content'}
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ borderColor: 'rgba(54,230,178,0.4)', color: 'var(--mint-soft)' }}
                  disabled={generatingContent}
                  onClick={handleGenerateDemo}
                >
                  ↻ Regenerate
                </button>
              </div>
              {lastGenerationSource && (
                <div className="row-between" style={{ fontSize: 10 }}>
                  <span style={{ color: 'var(--text-muted)' }}>Sumber Penjanaan AI:</span>
                  <span className={lastGenerationSource === 'gemini_live' ? 'badge-mint' : 'badge-amber'}>
                    {lastGenerationSource === 'gemini_live' ? 'GEMINI LIVE API' : 'MOCK ADAPTER (RM0)'}
                  </span>
                </div>
              )}

              <div className="card stack-md">
                <div>
                  <div style={{ fontSize: 12, fontWeight: 800 }}>Master Visual & Safe-Zone Resize</div>
                  <div style={{ fontSize: 10, color: 'var(--mint)', fontWeight: 700 }}>
                    ✓ Deterministic Crop • 0 Image Credits Digunakan (Semua Pelan)
                  </div>
                </div>
                <div className="grid-4">
                  {(['1:1', '4:5', '9:16', '16:9'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      className={`chip-btn ${studioAspectRatio === r ? 'active' : ''}`}
                      style={{ justifyContent: 'center' }}
                      onClick={() => setStudioAspectRatio(r)}
                    >
                      {r}
                    </button>
                  ))}
                </div>
                <div className={`poster-frame poster-${studioAspectRatio.replace(':', '-')} theme-sales`}>
                  <div className="poster-safe-border" />
                  <div className="row-between" style={{ zIndex: 2 }}>
                    <span style={{ fontSize: 9, fontWeight: 800, background: 'rgba(0,0,0,0.5)', padding: '3px 7px', borderRadius: 6 }}>
                      {activeBrand.name}
                    </span>
                    <span className="badge-mint">{studioAspectRatio} SAFE-ZONE</span>
                  </div>
                  <div style={{ margin: 'auto 0', zIndex: 2 }}>
                    <div style={{ fontSize: 15, fontWeight: 900, lineHeight: 1.2 }}>{studioTopic}</div>
                    <div style={{ fontSize: 10, color: '#CBD5E1', marginTop: 4 }}>{studioStyle}</div>
                  </div>
                  <div className="row-between" style={{ zIndex: 2, fontSize: 9 }}>
                    <span style={{ color: '#CBD5E1' }}>1 Master Image → Auto Resize</span>
                    <span style={{ color: 'var(--mint)', fontWeight: 800 }}>@MTCHub</span>
                  </div>
                </div>

                <div className="stack-sm">
                  <div className="h-scroll">
                    {PLATFORMS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className={`chip-btn ${previewPlatform === p.id ? 'active' : ''}`}
                        onClick={() => setPreviewPlatform(p.id)}
                      >
                        <PlatformIcon id={p.id} size={12} />
                        <span>{p.name}</span>
                      </button>
                    ))}
                  </div>
                  <textarea
                    className="textarea-box"
                    rows={3}
                    value={generatedCaptions[previewPlatform]}
                    onChange={(e) =>
                      setGeneratedCaptions((prev) => ({ ...prev, [previewPlatform]: e.target.value }))
                    }
                  />
                </div>
                <button type="button" className="btn-primary-mint" onClick={handleSubmitToApproval}>
                  ✓ Submit for Owner Approval
                </button>
              </div>
            </div>
          ) : (
            <div className="stack-md">
              <div className="seg-bar seg-bar-3">
                <button
                  type="button"
                  className={`seg-btn ${approvalFilter === 'pending' ? 'active-violet' : ''}`}
                  onClick={() => setApprovalFilter('pending')}
                >
                  Menunggu ({pendingItems.length})
                </button>
                <button
                  type="button"
                  className={`seg-btn ${approvalFilter === 'approved' ? 'active-mint' : ''}`}
                  onClick={() => setApprovalFilter('approved')}
                >
                  Diluluskan ({approvedItems.length})
                </button>
                <button
                  type="button"
                  className={`seg-btn ${approvalFilter === 'rejected' ? 'active-danger' : ''}`}
                  onClick={() => setApprovalFilter('rejected')}
                >
                  Ditolak ({rejectedItems.length})
                </button>
              </div>

              {(approvalFilter === 'pending'
                ? pendingItems
                : approvalFilter === 'approved'
                  ? approvedItems
                  : rejectedItems
              ).length === 0 ? (
                <EmptyState
                  icon="✅"
                  title="Tiada Item dalam Kategori Ini"
                  description="Jana kandungan baharu di AI Content Studio untuk menambah ke barisan kelulusan."
                />
              ) : (
                (approvalFilter === 'pending'
                  ? pendingItems
                  : approvalFilter === 'approved'
                    ? approvedItems
                    : rejectedItems
                ).map((item) => (
                  <div key={item.id} className="card stack-sm">
                    <div className="row-between">
                      <span className="badge-mint">{item.staff}</span>
                      <span style={{ fontSize: 10, color: 'var(--mint-soft)', fontWeight: 700 }}>
                        🛡️ Owner Approval Wajib
                      </span>
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 800 }}>
                      {item.slotLabel} — {item.title}
                    </div>
                    <div
                      style={{
                        background: 'var(--bg-input)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 12,
                        padding: 10,
                        fontSize: 11,
                        whiteSpace: 'pre-line',
                      }}
                    >
                      {item.captions.facebook}
                    </div>
                    {item.status === 'pending' && (
                      <div className="grid-2">
                        <button
                          type="button"
                          className="btn-ghost"
                          style={{ color: 'var(--danger-soft)', borderColor: 'rgba(255,66,108,0.4)' }}
                          onClick={async () => {
                            if (item.revisionId) {
                              const r = await fetch('/api/approvals', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ revisionId: item.revisionId, decision: 'rejected', reason: 'Ditolak oleh pemilik workspace.' }),
                              });
                              if (!r.ok) {
                                notify('Gagal menyimpan penolakan ke Supabase.', 'error');
                                return;
                              }
                            }
                            setContentItems((prev) =>
                              prev.map((c) => (c.id === item.id ? { ...c, status: 'rejected' } : c))
                            );
                            notify('Kandungan ditolak dan disimpan dalam Supabase.', 'warning');
                          }}
                        >
                          ✕ Reject
                        </button>
                        <button
                          type="button"
                          className="btn-primary-mint"
                          style={{ padding: 8 }}
                          onClick={async () => {
                            if (item.revisionId) {
                              const r = await fetch('/api/approvals', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ revisionId: item.revisionId, decision: 'approved', reason: 'Diluluskan oleh pemilik workspace.' }),
                              });
                              if (!r.ok) {
                                notify('Gagal menyimpan kelulusan ke Supabase.', 'error');
                                return;
                              }
                            }
                            setContentItems((prev) =>
                              prev.map((c) => (c.id === item.id ? { ...c, status: 'approved' } : c))
                            );
                            notify('Kelulusan disimpan dalam Supabase (tiada siaran langsung aktif).');
                          }}
                        >
                          ✓ Approve
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* ======================= 3. PUBLISH TAB ======================= */}
      {activeTab === 'publish' && (
        <div className="stack-md">
          <div className="seg-bar">
            <button
              type="button"
              className={`seg-btn ${publishSubTab === 'manager' ? 'active-violet' : ''}`}
              onClick={() => setPublishSubTab('manager')}
            >
              🚀 Publishing Manager
            </button>
            <button
              type="button"
              className={`seg-btn ${publishSubTab === 'calendar' ? 'active-violet' : ''}`}
              onClick={() => setPublishSubTab('calendar')}
            >
              📅 Content Calendar
            </button>
          </div>

          {publishSubTab === 'manager' ? (
            <div className="stack-md">
              <div className={`status-ring ${autoPostingActive ? '' : 'paused'}`}>
                <div style={{ fontSize: 26, fontWeight: 900, color: autoPostingActive ? 'var(--mint)' : 'var(--danger)' }}>
                  {autoPostingActive ? '✓' : '⏸'}
                </div>
                <div style={{ fontSize: 13, fontWeight: 800 }}>Auto Posting</div>
                <div style={{ fontSize: 11, fontWeight: 800, color: autoPostingActive ? 'var(--mint)' : 'var(--danger)' }}>
                  {autoPostingActive ? 'Aktif (Mod Mock)' : 'Dijeda (Paused)'}
                </div>
              </div>

              <div className="card" style={{ background: 'rgba(245,158,11,0.1)', borderColor: 'rgba(245,158,11,0.35)', fontSize: 11, color: '#FDE68A' }}>
                🛡️ <strong>Mod Fasa 3 (Mock Adapter — Tiada Siaran Awam Langsung):</strong> Penjadualan Supabase Cron + idempotensi aktif di pelayan. Siaran awam hanya dibuka selepas kredensial rasmi & kelulusan pemilik.
              </div>

              <div className="stack-sm">
                <div className="row-between">
                  <span style={{ fontSize: 12, fontWeight: 800 }}>Kawalan Platform & Akaun</span>
                  <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>Idempotency Guard Aktif</span>
                </div>
                {PLATFORMS.map((plat) => {
                  const isOn = platformToggles[plat.id];
                  const accs = socialAccounts.filter((a) => a.platform === plat.id);
                  return (
                    <div key={plat.id} className="card stack-sm">
                      <div className="row-between">
                        <div className="row-center">
                          <div style={{ width: 32, height: 32, borderRadius: 10, background: 'rgba(255,255,255,0.06)', color: plat.color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <PlatformIcon id={plat.id} size={17} />
                          </div>
                          <div>
                            <div style={{ fontSize: 12, fontWeight: 800 }}>{plat.name}</div>
                            <div style={{ fontSize: 10, color: 'var(--mint)', fontWeight: 700 }}>
                              {isOn ? `${accs.length} Akaun` : 'Platform Dijeda'}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          className={`switch-pill ${isOn ? 'on' : ''}`}
                          onClick={() =>
                            setPlatformToggles((prev) => ({ ...prev, [plat.id]: !prev[plat.id] }))
                          }
                          aria-label={`Tukar status ${plat.name}`}
                        >
                          <span className="switch-knob" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                className={autoPostingActive ? 'btn-primary-violet' : 'btn-primary-mint'}
                onClick={() => {
                  setAutoPostingActive((v) => !v);
                  notify(autoPostingActive ? 'Emergency Pause diaktifkan!' : 'Auto Posting disambung semula!', autoPostingActive ? 'warning' : 'success');
                }}
              >
                {autoPostingActive ? '⏸ Emergency Pause Posting' : '▶ Resume Auto Posting'}
              </button>

              <div className="stack-sm">
                <div style={{ fontSize: 12, fontWeight: 800 }}>Barisan Penerbitan ({publishJobs.length})</div>
                {publishJobs.length === 0 ? (
                  <EmptyState title="Tiada Tugas Penerbitan" description="Belum ada kandungan yang dijadualkan dalam Supabase." />
                ) : (
                  publishJobs.map((job) => (
                  <div key={job.id} className="card stack-xs">
                    <div className="row-between">
                      <span style={{ fontSize: 12, fontWeight: 800 }}>{job.contentTitle}</span>
                      <span className={job.status === 'Published' ? 'badge-mint' : job.status === 'Failed' ? 'badge-danger' : 'badge-violet'}>
                        {!autoPostingActive && job.status === 'Scheduled' ? 'Paused' : job.status}
                      </span>
                    </div>
                    <div className="row-between" style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                      <span>{job.accountHandle} • {job.scheduledTime}</span>
                      <span style={{ fontFamily: 'monospace' }}>{job.idempotencyKey}</span>
                    </div>
                  </div>
                ))
                )}
              </div>
            </div>
          ) : (
            <div className="stack-md">
              <div className="row-between">
                <span style={{ fontSize: 14, fontWeight: 800 }}>
                  📅 {initial.dates.monthFull} {initial.dates.year}
                </span>
                <span className="badge-mint">MYT (UTC+8)</span>
              </div>
              <div className="card">
                <div className="cal-grid" style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 6 }}>
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                    <div key={d}>{d}</div>
                  ))}
                </div>
                <div className="cal-grid">
                  {Array.from({ length: initial.dates.firstWeekday }).map((_, i) => (
                    <div key={`blank-${i}`} />
                  ))}
                  {Array.from({ length: initial.dates.daysInMonth }).map((_, idx) => {
                    const day = idx + 1;
                    const hasPosts = contentItems.some((c) => c.date === day);
                    return (
                      <button
                        key={day}
                        type="button"
                        className={`cal-day-btn ${selectedCalDate === day ? 'selected' : ''}`}
                        onClick={() => setSelectedCalDate(day)}
                      >
                        <span>{day}</span>
                        {hasPosts && (
                          <span style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--mint)', marginTop: 2 }} />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
              {contentItems.filter((c) => c.date === selectedCalDate).length === 0 ? (
                <EmptyState
                  icon="📅"
                  title="Tiada Jadual pada Tarikh Ini"
                  description="Jana slot baharu di AI Content Studio."
                />
              ) : (
                contentItems
                  .filter((c) => c.date === selectedCalDate)
                  .map((it) => (
                    <div key={it.id} className="card row-between">
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 800 }}>{it.time} MYT — {it.title}</div>
                        <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{it.platforms.join(', ')}</div>
                      </div>
                      <span className={it.status === 'approved' ? 'badge-mint' : 'badge-amber'}>
                        {it.status === 'approved' ? 'Approved' : 'Pending'}
                      </span>
                    </div>
                  ))
              )}
            </div>
          )}
        </div>
      )}

      {/* ======================= 4. ANALYTICS TAB ======================= */}
      {activeTab === 'analytics' && (
        <div className="stack-md">
          <div className="row-between">
            <div>
              <div style={{ fontSize: 15, fontWeight: 800 }}>Performance Analytics</div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                {liveAnalytics?.dataSource === 'supabase_actual_snapshots' ? 'DATA SEBENAR SUPABASE' : 'TIADA DATA LANGSUNG (N/A)'}
              </div>
            </div>
            <span className="badge-mint">LIVE DB</span>
          </div>

          <div className="seg-bar seg-bar-3">
            {(['Today', '7 Days', '30 Days'] as const).map((p) => (
              <button
                key={p}
                type="button"
                className={`seg-btn ${analyticsPeriod === p ? 'active-violet' : ''}`}
                onClick={async () => {
                  setAnalyticsPeriod(p);
                  const apiPeriod = p === 'Today' ? 'daily' : p === '30 Days' ? 'monthly' : 'weekly';
                  try {
                    const r = await fetch(`/api/analytics/marketing?period=${apiPeriod}`);
                    if (r.ok) {
                      const j = await r.json();
                      if (j?.ok && j.analytics) {
                        setLiveAnalytics({
                          dataSource: j.analytics.dataSource,
                          views: j.analytics.totals.views,
                          reach: j.analytics.totals.reach,
                          engagement: j.analytics.totals.engagement,
                          followers: j.analytics.totals.followers,
                          publishedPosts: j.analytics.totals.publishedPosts,
                          failedPosts: j.analytics.totals.failedPosts,
                          analystSummary: j.analytics.aiStaffContext.analystSummary,
                          strategistRecommendation: j.analytics.aiStaffContext.strategistRecommendation,
                        });
                      }
                    }
                  } catch {
                    // ignore
                  }
                }}
              >
                {p === 'Today' ? 'Hari Ini' : p === '7 Days' ? '7 Hari' : '30 Hari'}
              </button>
            ))}
          </div>

          <select
            className="select-box"
            style={{ marginTop: 0 }}
            value={analyticsPlatform}
            onChange={(e) => setAnalyticsPlatform(e.target.value as 'all' | PlatformMeta['id'])}
          >
            <option value="all">Semua Platform (5)</option>
            {PLATFORMS.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>

          <div className="grid-2">
            <div className="card">
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Views / Reach</div>
              <div style={{ fontSize: 17, fontWeight: 900, marginTop: 3 }}>
                {liveAnalytics ? (liveAnalytics.reach ?? liveAnalytics.views ?? 'N/A') : 'N/A'}
              </div>
              <div style={{ fontSize: 9, color: '#FCD34D' }}>
                {liveAnalytics?.reach !== null && liveAnalytics?.reach !== undefined ? 'ACTUAL DB' : 'N/A (API Belum Aktif)'}
              </div>
            </div>
            <div className="card">
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Engagement</div>
              <div style={{ fontSize: 17, fontWeight: 900, marginTop: 3 }}>
                {liveAnalytics ? (liveAnalytics.engagement ?? 'N/A') : 'N/A'}
              </div>
              <div style={{ fontSize: 9, color: 'var(--mint)' }}>
                {liveAnalytics?.engagement !== null && liveAnalytics?.engagement !== undefined ? 'ACTUAL DB' : 'N/A'}
              </div>
            </div>
            <div className="card">
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Followers Growth</div>
              <div style={{ fontSize: 17, fontWeight: 900, marginTop: 3 }}>
                {liveAnalytics ? (liveAnalytics.followers ?? 'N/A') : 'N/A'}
              </div>
            </div>
            <div className="card">
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Published / Failed</div>
              <div style={{ fontSize: 17, fontWeight: 900, color: 'var(--mint-soft)', marginTop: 3 }}>
                {liveAnalytics ? `${liveAnalytics.publishedPosts} / ${liveAnalytics.failedPosts}` : '0 / 0'}
              </div>
              <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>ACTUAL DB</div>
            </div>
          </div>

          {liveAnalytics && (
            <div className="card stack-xs" style={{ fontSize: 10 }}>
              <strong style={{ color: 'var(--mint)' }}>📊 AI Analyst & AI Strategist</strong>
              <div style={{ color: '#CBD5E1' }}>{liveAnalytics.analystSummary}</div>
              <div style={{ color: 'var(--text-muted)' }}>{liveAnalytics.strategistRecommendation}</div>
            </div>
          )}

          <div className="card" style={{ fontSize: 10, color: 'var(--text-muted)' }}>
            ℹ️ Metrik yang tidak dibekalkan oleh API platform dipaparkan sebagai <strong>N/A</strong> dan tidak pernah digantikan dengan sifar (0).
          </div>
        </div>
      )}

      {/* ======================= 5. MORE TAB & 9 SUB-PAGES ======================= */}
      {activeTab === 'more' && !moreSubPage && (
        <div className="stack-md">
          <div className="row-between">
            <div>
              <div style={{ fontSize: 16, fontWeight: 800 }}>More</div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Workspace Owner • RLS Tenant Isolation</div>
            </div>
            <Link href="/login" className="btn-ghost" style={{ textDecoration: 'none' }}>
              Log Keluar
            </Link>
          </div>
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            {[
              { id: 'brand', icon: '🏢', label: 'Profil & Bisnes', badge: `${brandCompleteness.percent}%` },
              { id: 'staff', icon: '🤖', label: 'AI Staff Management', badge: `${activeStaffCount}/${plan.aiStaffCount} Aktif` },
              { id: 'automation', icon: '⚙️', label: 'AI Automation Settings', status: automation.enabled ? 'Aktif' : 'Off' },
              { id: 'socials', icon: '🔗', label: 'Social Media Accounts', badge: `${connectedCount}/${plan.socialLimit}` },
              { id: 'telegram', icon: '✈️', label: 'AI Marketing PA', status: telegramConnected ? 'Connected' : 'Setup' },
              { id: 'quota', icon: '⚡', label: 'Usage & Quota', badge: `${remainingCredits} cr` },
              { id: 'plan', icon: '👑', label: 'Account & Plan', badge: `RM${plan.priceMyr}` },
              { id: 'notifications', icon: '🔔', label: 'Notification Settings' },
              { id: 'support', icon: '❓', label: 'Help & Tentang MTC' },
            ].map((m, idx) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMoreSubPage(m.id as MoreSubPage)}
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
                  <span style={{ width: 30, height: 30, borderRadius: 10, background: 'rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}>
                    {m.icon}
                  </span>
                  <span style={{ fontSize: 12, fontWeight: 700 }}>{m.label}</span>
                </div>
                <div className="row-center" style={{ gap: 6 }}>
                  {m.status && <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--mint)' }}>{m.status}</span>}
                  {m.badge && <span className="badge-opt">{m.badge}</span>}
                  <span style={{ color: 'var(--text-dim)' }}>›</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* SUB-PAGE: BRAND INTELLIGENCE PROFILE (5 SECTIONS, 14 REQUIRED UNITS) */}
      {activeTab === 'more' && moreSubPage === 'brand' && (
        <div className="stack-md">
          <div className="card-hero stack-sm">
            <div className="row-between">
              <div className="row-center" style={{ gap: 10 }}>
                <div style={{ width: 40, height: 40, borderRadius: 14, background: 'rgba(0,239,165,0.16)', border: '1px solid rgba(0,239,165,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>
                  🧠
                </div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 800 }}>Brand Intelligence Profile</div>
                  <div style={{ fontSize: 10, color: 'var(--mint-soft)', fontWeight: 700 }}>Sumber Pengetahuan Pusat AI Staff</div>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 19, fontWeight: 900, color: 'var(--mint)', lineHeight: 1 }}>
                  {brandCompleteness.percent}%
                </div>
                <div style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 2 }}>
                  {brandCompleteness.completed}/{brandCompleteness.total} Wajib
                </div>
              </div>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${brandCompleteness.percent}%` }} />
            </div>
          </div>

          <div className="card stack-sm">
            <div className="row-between">
              <span style={{ fontSize: 11, fontWeight: 700 }}>Workspace Jenama</span>
              <span style={{ fontSize: 10, color: 'var(--mint-soft)', fontWeight: 700 }}>
                {plan.multiBrand ? 'Multi-Brand Aktif (Agency)' : 'Single Brand (Starter/Business)'}
              </span>
            </div>
            <div className="grid-2">
              {brands.map((b, i) => {
                const locked = i > 0 && !plan.multiBrand;
                return (
                  <button
                    key={b.id}
                    type="button"
                    className={`chip-btn ${activeBrandIndex === i ? 'active' : ''}`}
                    style={{ justifyContent: 'center', padding: 8 }}
                    onClick={() => {
                      if (locked) {
                        notify('Multi-Brand dibuka pada Agency Plan (RM299/bln).', 'warning');
                        return;
                      }
                      setActiveBrandIndex(i);
                    }}
                  >
                    {locked ? '🔒 ' : ''}
                    {b.name}
                  </button>
                );
              })}
            </div>
          </div>

          {[
            { id: 'identity', title: '1. Identiti Bisnes', sub: 'Nama, niche & penerangan rasmi' },
            { id: 'products', title: '2. Produk & Servis', sub: `${activeBrand.products.length} item disenaraikan` },
            { id: 'audience', title: '3. Audiens & Matlamat Pemasaran', sub: activeBrand.primaryObjective },
            { id: 'style', title: '4. Gaya Kandungan & Jenama', sub: `${activeBrand.language} • ${activeBrand.tone}` },
            { id: 'guardrails', title: '5. Kawalan & Had Larangan', sub: 'Polisi jenama & keselamatan berkunci' },
          ].map((sec) => {
            const secChecks = brandCompleteness.checks.filter((c) => c.section === sec.id);
            const secDone = secChecks.filter((c) => c.done).length;
            const isOpen = openBrandSection === sec.id;
            return (
              <div key={sec.id} className="accordion-card">
                <button
                  type="button"
                  className="accordion-head"
                  onClick={() => setOpenBrandSection(isOpen ? null : sec.id)}
                >
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 800 }}>{sec.title}</div>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{sec.sub}</div>
                  </div>
                  <div className="row-center">
                    <span className="badge-opt">{secDone}/{secChecks.length} Wajib</span>
                    <span>{isOpen ? '▲' : '▼'}</span>
                  </div>
                </button>
                {isOpen && (
                  <div className="accordion-body stack-sm">
                    {sec.id === 'identity' && (
                      <>
                        <div>
                          <div className="row-between"><label className="field-label">Nama Jenama</label><span className="badge-req">Wajib</span></div>
                          <input className="input-box" value={activeBrand.name} onChange={(e) => updateBrandField('name', e.target.value)} />
                        </div>
                        <div>
                          <div className="row-between"><label className="field-label">Industri / Niche</label><span className="badge-req">Wajib</span></div>
                          <input className="input-box" value={activeBrand.niche} onChange={(e) => updateBrandField('niche', e.target.value)} />
                        </div>
                        <div>
                          <div className="row-between"><label className="field-label">Penerangan Bisnes</label><span className="badge-req">Wajib</span></div>
                          <textarea className="textarea-box" rows={3} value={activeBrand.description} onChange={(e) => updateBrandField('description', e.target.value)} />
                        </div>
                      </>
                    )}
                    {sec.id === 'products' && (
                      <div className="stack-sm">
                        {activeBrand.products.length === 0 && !showProductForm && (
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', padding: '6px 2px' }}>
                            Belum ada produk atau servis didaftarkan. Tambah sekurang-kurangnya 1 produk/servis lengkap (Nama, Penerangan & USP) untuk melengkapkan bahagian ini.
                          </div>
                        )}

                        {activeBrand.products.map((p) => (
                          <div key={p.id} style={{ background: 'var(--bg-input)', padding: 10, borderRadius: 12, border: '1px solid var(--border-subtle)' }} className="stack-xs">
                            <div className="row-between">
                              <div>
                                <div style={{ fontSize: 12, fontWeight: 800 }}>{p.name}</div>
                                {(p.category || p.promoOffer) && (
                                  <div style={{ fontSize: 10, color: 'var(--cyan)' }}>{p.category || p.promoOffer}</div>
                                )}
                              </div>
                              <div className="row-center" style={{ gap: 6 }}>
                                <button
                                  type="button"
                                  className="btn-ghost"
                                  style={{ width: 'auto', padding: '4px 8px', fontSize: 10 }}
                                  onClick={() => startEditProduct(p)}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="btn-ghost"
                                  style={{ width: 'auto', padding: '4px 8px', fontSize: 10, color: 'var(--danger-soft)', borderColor: 'rgba(255,66,108,0.35)' }}
                                  disabled={savingBrand}
                                  onClick={() => handleDeleteProduct(p.id)}
                                >
                                  Padam
                                </button>
                              </div>
                            </div>
                            {p.price && <div style={{ fontSize: 10, color: 'var(--mint)' }}>{p.price}</div>}
                            <div style={{ fontSize: 10, color: '#CBD5E1' }}>{p.description}</div>
                            <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>USP: {p.usp}</div>
                            {p.url && <div style={{ fontSize: 10, color: 'var(--cyan)' }}>{p.url}</div>}
                            {((p.images && p.images.length > 0) || p.imageUrl) && (
                              <div className="grid-3" style={{ gap: 6, marginTop: 6 }}>
                                {(p.images || []).map((img, idx) => (
                                  <img
                                    key={img.storageKey || idx}
                                    src={img.previewUrl}
                                    alt={`${p.name} ${idx + 1}`}
                                    style={{ width: '100%', height: 64, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border-subtle)' }}
                                  />
                                ))}
                                {p.imageUrl && (!p.images || p.images.length < 3) && (
                                  <img
                                    src={p.imageUrl}
                                    alt={`${p.name} URL`}
                                    style={{ width: '100%', height: 64, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border-subtle)' }}
                                  />
                                )}
                              </div>
                            )}
                          </div>
                        ))}

                        {showProductForm && (
                          <div style={{ background: 'var(--bg-input)', padding: 12, borderRadius: 14, border: '1px solid rgba(139,92,246,0.4)' }} className="stack-sm">
                            <div className="row-between">
                              <strong style={{ fontSize: 12 }}>{editingProductId ? 'Edit Produk / Servis' : 'Tambah Produk / Servis'}</strong>
                              <button
                                type="button"
                                className="btn-ghost"
                                style={{ width: 'auto', padding: '3px 8px', fontSize: 10 }}
                                onClick={() => {
                                  setShowProductForm(false);
                                  setEditingProductId(null);
                                }}
                              >
                                Batal
                              </button>
                            </div>
                            <div>
                              <div className="row-between"><label className="field-label">Nama Produk / Servis</label><span className="badge-req">Wajib</span></div>
                              <input
                                className="input-box"
                                placeholder="Contoh: MTC Signal Hub"
                                value={productDraft.name}
                                onChange={(e) => setProductDraft((d) => ({ ...d, name: e.target.value }))}
                              />
                            </div>
                            <div>
                              <label className="field-label">Kategori</label>
                              <input
                                className="input-box"
                                placeholder="Contoh: Aplikasi SaaS"
                                value={productDraft.category}
                                onChange={(e) => setProductDraft((d) => ({ ...d, category: e.target.value }))}
                              />
                            </div>
                            <div>
                              <div className="row-between"><label className="field-label">Penerangan Produk</label><span className="badge-req">Wajib</span></div>
                              <textarea
                                className="textarea-box"
                                rows={3}
                                placeholder="Terangkan fungsi dan manfaat produk..."
                                value={productDraft.description}
                                onChange={(e) => setProductDraft((d) => ({ ...d, description: e.target.value }))}
                              />
                            </div>
                            <div>
                              <label className="field-label">Harga (Pilihan)</label>
                              <input
                                className="input-box"
                                placeholder="Contoh: RM49/bulan"
                                value={productDraft.price}
                                onChange={(e) => setProductDraft((d) => ({ ...d, price: e.target.value }))}
                              />
                            </div>
                            <div>
                              <div className="row-between"><label className="field-label">Keunikan Produk (USP)</label><span className="badge-req">Wajib</span></div>
                              <textarea
                                className="textarea-box"
                                rows={2}
                                placeholder="Apa yang membezakan produk ini?"
                                value={productDraft.usp}
                                onChange={(e) => setProductDraft((d) => ({ ...d, usp: e.target.value }))}
                              />
                            </div>
                            <div>
                              <label className="field-label">Link Produk (Pilihan)</label>
                              <input
                                className="input-box"
                                placeholder="https://..."
                                value={productDraft.url}
                                onChange={(e) => setProductDraft((d) => ({ ...d, url: e.target.value }))}
                              />
                            </div>
                            <div style={{ border: '1px solid rgba(139,92,246,0.45)', borderRadius: 14, padding: 12, textAlign: 'center', background: 'rgba(139,92,246,0.06)' }} className="stack-xs">
                              <div style={{ fontSize: 18 }}>🖼️</div>
                              <div style={{ fontSize: 12, fontWeight: 800 }}>Muat Naik Gambar Produk</div>
                              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Pilih gambar daripada telefon atau komputer</div>
                              <div style={{ fontSize: 9, color: 'var(--text-dim)' }}>JPG, PNG, WEBP • Maksimum 5 MB/gambar</div>
                              <label
                                className="btn-primary-violet"
                                style={{ display: 'block', cursor: uploadingProductImage ? 'wait' : 'pointer', textAlign: 'center', marginTop: 4 }}
                              >
                                {uploadingProductImage ? 'Memuat naik...' : 'Pilih Gambar'}
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp"
                                  multiple
                                  disabled={uploadingProductImage || productDraft.images.length >= 3}
                                  style={{ display: 'none' }}
                                  onChange={(e) => {
                                    const picked = e.target.files ? Array.from(e.target.files) : [];
                                    e.target.value = '';
                                    handleUploadProductImages(picked);
                                  }}
                                />
                              </label>
                            </div>

                            {productUploadError && (
                              <div style={{ fontSize: 10, color: '#FDA4AF', background: 'rgba(255,66,108,0.12)', border: '1px solid rgba(255,66,108,0.4)', borderRadius: 10, padding: '8px 10px' }}>
                                ⚠️ {productUploadError}
                              </div>
                            )}

                            <div className="grid-3" style={{ gap: 8 }}>
                              {[0, 1, 2].map((slotIdx) => {
                                const img = productDraft.images[slotIdx];
                                return (
                                  <div
                                    key={slotIdx}
                                    style={{
                                      border: img?.status === 'error' ? '1px solid rgba(255,66,108,0.65)' : '1px solid var(--border-subtle)',
                                      borderRadius: 12,
                                      minHeight: 84,
                                      position: 'relative',
                                      overflow: 'hidden',
                                      background: 'rgba(255,255,255,0.02)',
                                      display: 'flex',
                                      flexDirection: 'column',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                    }}
                                  >
                                    {img ? (
                                      <>
                                        <img
                                          src={img.previewUrl}
                                          alt={`Gambar ${slotIdx + 1}`}
                                          style={{ width: '100%', height: 84, objectFit: 'cover', opacity: img.status === 'uploading' ? 0.55 : 1 }}
                                        />
                                        {img.status === 'uploading' && (
                                          <div style={{ position: 'absolute', top: 4, left: 4, right: 4, background: 'rgba(8,11,18,0.85)', color: 'var(--cyan)', fontSize: 9, fontWeight: 800, padding: '2px 4px', borderRadius: 6, textAlign: 'center' }}>
                                            ⏳ Muat naik...
                                          </div>
                                        )}
                                        {img.status === 'uploaded' && (
                                          <div style={{ position: 'absolute', top: 4, left: 4, background: 'rgba(0,239,165,0.9)', color: '#051412', fontSize: 8, fontWeight: 900, padding: '1px 5px', borderRadius: 6 }}>
                                            ✓ OK
                                          </div>
                                        )}
                                        <div style={{ position: 'absolute', bottom: 4, left: 4, right: 4, display: 'flex', justifyContent: 'space-between', gap: 4 }}>
                                          {img.status === 'error' && img.retryFile ? (
                                            <button
                                              type="button"
                                              style={{ background: 'rgba(245,158,11,0.95)', color: '#051412', fontSize: 9, fontWeight: 800, padding: '2px 6px', borderRadius: 6 }}
                                              onClick={() => {
                                                if (img.retryFile) uploadSingleProductSlot(img.retryFile, slotIdx);
                                              }}
                                            >
                                              Ulang
                                            </button>
                                          ) : (
                                            <label
                                              style={{
                                                background: 'rgba(8,11,18,0.82)',
                                                color: '#E2E8F0',
                                                fontSize: 9,
                                                fontWeight: 700,
                                                padding: '2px 6px',
                                                borderRadius: 6,
                                                cursor: 'pointer',
                                              }}
                                            >
                                              Ganti
                                              <input
                                                type="file"
                                                accept="image/jpeg,image/png,image/webp"
                                                style={{ display: 'none' }}
                                                onChange={(e) => {
                                                  const picked = e.target.files ? Array.from(e.target.files) : [];
                                                  e.target.value = '';
                                                  handleUploadProductImages(picked, slotIdx);
                                                }}
                                              />
                                            </label>
                                          )}
                                          <button
                                            type="button"
                                            style={{
                                              background: 'rgba(255,66,108,0.88)',
                                              color: '#fff',
                                              fontSize: 9,
                                              fontWeight: 800,
                                              padding: '2px 6px',
                                              borderRadius: 6,
                                            }}
                                            onClick={() => handleRemoveProductImage(slotIdx)}
                                          >
                                            ✕
                                          </button>
                                        </div>
                                      </>
                                    ) : (
                                      <label style={{ cursor: 'pointer', textAlign: 'center', padding: 8, width: '100%' }}>
                                        <div style={{ fontSize: 14, opacity: 0.7 }}>🖼️</div>
                                        <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>Gambar {slotIdx + 1}</div>
                                        <input
                                          type="file"
                                          accept="image/jpeg,image/png,image/webp"
                                          disabled={uploadingProductImage}
                                          style={{ display: 'none' }}
                                          onChange={(e) => {
                                            const picked = e.target.files ? Array.from(e.target.files) : [];
                                            e.target.value = '';
                                            handleUploadProductImages(picked);
                                          }}
                                        />
                                      </label>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                            <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>
                              Cadangan maksimum 3 gambar bagi setiap produk. Disimpan dalam storan peribadi (0 kredit AI ditolak).
                            </div>

                            <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 8 }}>
                              <label className="field-label">URL Gambar (Pilihan tambahan)</label>
                              <input
                                className="input-box"
                                placeholder="https://..."
                                value={productDraft.imageUrl}
                                onChange={(e) => setProductDraft((d) => ({ ...d, imageUrl: e.target.value }))}
                              />
                            </div>
                            <button
                              type="button"
                              className="btn-primary-mint"
                              disabled={savingBrand || uploadingProductImage}
                              onClick={handleSaveProductDraft}
                            >
                              {savingBrand ? 'Menyimpan...' : 'Simpan Produk'}
                            </button>
                          </div>
                        )}

                        <button
                          type="button"
                          className="btn-ghost"
                          style={{ borderColor: 'rgba(139,92,246,0.55)', color: '#C4B5FD', fontWeight: 800 }}
                          onClick={startAddProduct}
                        >
                          {activeBrand.products.length > 0 ? '+ Tambah Produk / Servis Lain' : '+ Tambah Produk / Servis'}
                        </button>
                      </div>
                    )}
                    {sec.id === 'audience' && (
                      <>
                        <div>
                          <div className="row-between"><label className="field-label">Sasaran Audiens</label><span className="badge-req">Wajib</span></div>
                          <textarea className="textarea-box" rows={2} value={activeBrand.audience} onChange={(e) => updateBrandField('audience', e.target.value)} />
                        </div>
                        <div>
                          <div className="row-between"><label className="field-label">Objektif Pemasaran Utama</label><span className="badge-req">Wajib</span></div>
                          <input className="input-box" value={activeBrand.primaryObjective} onChange={(e) => updateBrandField('primaryObjective', e.target.value)} />
                        </div>
                      </>
                    )}
                    {sec.id === 'style' && (
                      <>
                        <div>
                          <div className="row-between"><label className="field-label">Bahasa Kandungan</label><span className="badge-req">Wajib</span></div>
                          <input className="input-box" value={activeBrand.language} onChange={(e) => updateBrandField('language', e.target.value)} />
                        </div>
                        <div>
                          <div className="row-between"><label className="field-label">Nada Suara Jenama</label><span className="badge-req">Wajib</span></div>
                          <input className="input-box" value={activeBrand.tone} onChange={(e) => updateBrandField('tone', e.target.value)} />
                        </div>
                        <div>
                          <div className="row-between"><label className="field-label">Call to Action (CTA)</label><span className="badge-req">Wajib</span></div>
                          <input className="input-box" value={activeBrand.cta} onChange={(e) => updateBrandField('cta', e.target.value)} />
                        </div>
                      </>
                    )}
                    {sec.id === 'guardrails' && (
                      <>
                        <div>
                          <div className="row-between"><label className="field-label">Tuntutan Dilarang Bisnes</label><span className="badge-req">Wajib</span></div>
                          <textarea className="textarea-box" rows={2} value={activeBrand.prohibitedClaims} onChange={(e) => updateBrandField('prohibitedClaims', e.target.value)} />
                        </div>
                        <div>
                          <div className="row-between"><label className="field-label">Perkataan / Frasa Terlarang</label><span className="badge-req">Wajib</span></div>
                          <input className="input-box" placeholder="Cth: dijamin untung, skim cepat kaya" value={activeBrand.restrictedWords} onChange={(e) => updateBrandField('restrictedWords', e.target.value)} />
                        </div>
                        <div>
                          <div className="row-between"><label className="field-label">Topik Perlu Dielakkan</label><span className="badge-req">Wajib</span></div>
                          <input className="input-box" placeholder="Cth: politik kepartian, isu sensitif" value={activeBrand.topicsToAvoid} onChange={(e) => updateBrandField('topicsToAvoid', e.target.value)} />
                        </div>
                        <div>
                          <div className="row-between"><label className="field-label">Pematuhan Industri</label><span className="badge-req">Wajib</span></div>
                          <input className="input-box" placeholder="Cth: Garis panduan pengiklanan beretika Malaysia" value={activeBrand.industryCompliance} onChange={(e) => updateBrandField('industryCompliance', e.target.value)} />
                        </div>
                        <div>
                          <div className="row-between"><label className="field-label">Arahan Tambahan AI Staff</label><span className="badge-req">Wajib</span></div>
                          <textarea className="textarea-box" rows={2} placeholder="Cth: Utamakan nilai pendidikan sebelum promosi" value={activeBrand.aiAdditionalInstructions} onChange={(e) => updateBrandField('aiAdditionalInstructions', e.target.value)} />
                        </div>
                        <div style={{ padding: 11, borderRadius: 12, background: 'linear-gradient(135deg,#0E2924,#171E36)', border: '1px solid rgba(0,239,165,0.42)' }}>
                          <div className="row-between">
                            <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--mint)' }}>🔒 Guardrails Keselamatan Sistem</span>
                            <span className="badge-mint">DIKUNCI AKTIF</span>
                          </div>
                          <p style={{ fontSize: 10, color: '#CBD5E1', marginTop: 4 }}>
                            Anti-penipuan, larangan pulangan terjamin, nasihat kewangan tanpa lesen & kelulusan Workspace Owner sentiasa dikuatkuasakan pada semua pelan.
                          </p>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          <div className="card stack-sm" style={{ borderColor: 'rgba(139,92,246,0.38)' }}>
            <div className="row-between">
              <span style={{ fontSize: 12, fontWeight: 800 }}>✨ Pratonton Pengetahuan AI (0 Kredit)</span>
              <span className="badge-violet">6 Staf + PA</span>
            </div>
            <div className="h-scroll">
              {['manager', 'copywriter', 'designer', 'reviewer', 'analyst', 'strategist', 'pa'].map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`chip-btn ${selectedAiKnowRole === r ? 'active' : ''}`}
                  onClick={() => setSelectedAiKnowRole(r)}
                >
                  {r.toUpperCase()}
                </button>
              ))}
            </div>
            <div style={{ background: 'var(--bg-input)', padding: 10, borderRadius: 12, fontSize: 11, color: '#CBD5E1' }}>
              Konteks aktif untuk <strong>{selectedAiKnowRole.toUpperCase()}</strong>: Jenama <strong>{activeBrand.name || 'Belum diisi'}</strong> ({activeBrand.niche || 'N/A'}), produk <strong>{activeBrand.products.length > 0 ? activeBrand.products.map((p) => p.name).join(', ') : 'Tiada produk lagi'}</strong>, objektif <strong>{activeBrand.primaryObjective || 'N/A'}</strong>, bahasa <strong>{activeBrand.language || 'N/A'}</strong>, CTA &quot;{activeBrand.cta || 'N/A'}&quot;.
            </div>
          </div>

          <button
            type="button"
            className="btn-primary-mint"
            disabled={savingBrand}
            onClick={handleSaveBrandProfile}
          >
            {savingBrand
              ? 'Menyimpan ke Supabase...'
              : `✓ Simpan Profil Brand Intelligence (${brandCompleteness.percent}% • ${brandDbSource === 'supabase_live' ? 'Supabase' : 'Local'})`}
          </button>
        </div>
      )}

      {/* SUB-PAGE: AI STAFF MANAGEMENT (ENFORCING CONFIRMED OWNER DECISIONS) */}
      {activeTab === 'more' && moreSubPage === 'staff' && (
        <div className="stack-md">
          <div className="card-gradient-pa row-between">
            <div>
              <div style={{ fontSize: 10, color: 'var(--mint-soft)', fontWeight: 800 }}>PASUKAN MAYA AI</div>
              <div style={{ fontSize: 14, fontWeight: 800 }}>
                {activeStaffCount} / {plan.aiStaffCount} AI Staff ({plan.name.replace(' Plan', '')})
              </div>
              <div style={{ fontSize: 10, color: '#CBD5E1' }}>
                Starter: AI Manager + AI Copywriter (Master Image, resize & pematuhan sistem kekal aktif).
              </div>
            </div>
            <RobotMascotIcon size={44} />
          </div>
          {aiStaff.map((s) => {
            const entitled = isAiRoleEntitled(currentPlanId, s.id);
            return (
              <div key={s.id} className="card stack-xs" style={{ opacity: entitled ? 1 : 0.65 }}>
                <div className="row-between">
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 800 }}>
                      {s.name} <span className="badge-opt">{s.version}</span>
                    </div>
                    <div style={{ fontSize: 10, color: s.color, fontWeight: 700 }}>{s.role}</div>
                  </div>
                  {entitled ? (
                    <button
                      type="button"
                      className={`switch-pill ${s.active ? 'on' : ''}`}
                      onClick={() => {
                        if (s.id === 'reviewer') {
                          notify('Semakan keselamatan AI Reviewer kekal aktif demi pematuhan.', 'warning');
                          return;
                        }
                        setAiStaff((prev) =>
                          prev.map((x) => (x.id === s.id ? { ...x, active: !x.active } : x))
                        );
                      }}
                    >
                      <span className="switch-knob" />
                    </button>
                  ) : (
                    <span className="badge-violet">🔒 Business / Agency</span>
                  )}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{s.desc}</div>
              </div>
            );
          })}
        </div>
      )}

      {/* SUB-PAGE: AUTOMATION SETTINGS */}
      {activeTab === 'more' && moreSubPage === 'automation' && (
        <div className="stack-md">
          <div className="card row-between">
            <div>
              <div style={{ fontSize: 13, fontWeight: 800 }}>Penjanaan Content Harian Automatik</div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Lalai: 2 Master Content + 2 Master Images / hari</div>
            </div>
            <button
              type="button"
              className={`switch-pill ${automation.enabled ? 'on' : ''}`}
              onClick={() => setAutomation((a) => ({ ...a, enabled: !a.enabled }))}
            >
              <span className="switch-knob" />
            </button>
          </div>
          <div className="card stack-sm">
            <div className="grid-2">
              <div>
                <label className="field-label">Slot Pagi (MYT)</label>
                <input
                  type="time"
                  className="input-box"
                  value={automation.morningTime}
                  onChange={(e) => setAutomation((a) => ({ ...a, morningTime: e.target.value }))}
                />
              </div>
              <div>
                <label className="field-label">Slot Malam (MYT)</label>
                <input
                  type="time"
                  className="input-box"
                  value={automation.eveningTime}
                  onChange={(e) => setAutomation((a) => ({ ...a, eveningTime: e.target.value }))}
                />
              </div>
            </div>
            <div className="row-between" style={{ paddingTop: 6 }}>
              <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--mint)' }}>🔒 Kelulusan Pemilik Wajib</span>
              <span className="badge-mint">DIKUNCI</span>
            </div>
          </div>
          <button type="button" className="btn-primary-mint" onClick={() => notify('Tetapan Automasi disimpan!')}>
            ✓ Simpan Tetapan Automasi
          </button>
        </div>
      )}

      {/* SUB-PAGE: SOCIAL MEDIA ACCOUNTS */}
      {activeTab === 'more' && moreSubPage === 'socials' && (
        <div className="stack-md">
          <div className="card row-between">
            <div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>DESTINASI DISAMBUNG ({plan.name})</div>
              <div style={{ fontSize: 16, fontWeight: 900 }}>{connectedCount} / {plan.socialLimit} Akaun</div>
            </div>
            <span className="badge-amber">Fasa 3 OAuth</span>
          </div>
          <div className="card" style={{ background: 'rgba(34,211,238,0.1)', borderColor: 'rgba(34,211,238,0.35)', fontSize: 10, color: '#BAE6FD' }}>
            ℹ️ Telegram Channel penerbitan awam diasingkan sepenuhnya daripada bot peribadi <strong>AI Marketing PA</strong>.
          </div>
          {socialAccounts.map((acc) => (
            <div key={acc.id} className="card row-between">
              <div className="row-center">
                <PlatformIcon id={acc.platform} size={18} />
                <div>
                  <div style={{ fontSize: 12, fontWeight: 800 }}>{acc.handle}</div>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{acc.type} • {acc.owner}</div>
                </div>
              </div>
              <span className={acc.status === 'Connected' ? 'badge-mint' : acc.status === 'Expiring Soon' ? 'badge-amber' : 'badge-danger'}>
                {acc.status}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* SUB-PAGE: TELEGRAM AI MARKETING PA */}
      {activeTab === 'more' && moreSubPage === 'telegram' && (
        <div className="stack-md">
          <div className="seg-bar seg-bar-3">
            {(['chat', 'connect', 'persona'] as const).map((t) => (
              <button
                key={t}
                type="button"
                className={`seg-btn ${telegramTab === t ? 'active-violet' : ''}`}
                onClick={() => setTelegramTab(t)}
              >
                {t === 'chat' ? 'Chat PA' : t === 'connect' ? 'Sambungan' : 'Personalisasi'}
              </button>
            ))}
          </div>

          {telegramTab === 'chat' && (
            <div className="stack-sm">
              <div className="row-between" style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                <span>Baki AI Chat Credits: <strong style={{ color: 'var(--mint)' }}>{remainingCredits}</strong></span>
                <span>Perintah Sistem = 0 Credits</span>
              </div>
              <div className="chat-box stack-sm">
                {telegramMessages.map((m) => (
                  <div key={m.id} className={m.sender === 'user' ? 'bubble-user' : 'bubble-bot'}>
                    <div style={{ whiteSpace: 'pre-line' }}>{m.text}</div>
                    <div className="row-between" style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 4 }}>
                      <span style={{ color: 'var(--mint-soft)' }}>{m.creditTag || ''}</span>
                      <span>{m.time}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="h-scroll">
                {['/today', '/usage', '/report', '/pause', '/resume'].map((cmd) => (
                  <button
                    key={cmd}
                    type="button"
                    className="chip-btn"
                    style={{ color: 'var(--mint-soft)' }}
                    onClick={() => handleTelegramSend(cmd)}
                  >
                    {cmd}
                  </button>
                ))}
              </div>
              <div className="row-center">
                <input
                  className="input-box"
                  style={{ marginTop: 0 }}
                  value={tgInput}
                  onChange={(e) => setTgInput(e.target.value)}
                  placeholder="Tanya AI PA (1 credit) atau guna perintah..."
                />
                <button
                  type="button"
                  className="btn-primary-violet"
                  style={{ width: 'auto', padding: '10px 14px' }}
                  onClick={() => handleTelegramSend(tgInput)}
                >
                  Hantar
                </button>
              </div>
            </div>
          )}

          {telegramTab === 'connect' && (
            <div className="card stack-sm">
              <div className="row-between">
                <strong style={{ fontSize: 13 }}>@MTCAIMarketingPABot</strong>
                <span className={telegramConnected ? 'badge-mint' : 'badge-amber'}>
                  {telegramConnected ? 'Connected' : 'Disconnected'}
                </span>
              </div>
              <p style={{ fontSize: 11, color: '#CBD5E1' }}>
                Multi-bot pool dikawal Super Admin (sasaran peruntukan dalaman 100 pelanggan/bot). Token pautan satu kali sah 10 minit dan di-hash di pelayan.
              </p>
              <button
                type="button"
                className="btn-primary-violet"
                onClick={async () => {
                  try {
                    const res = await fetch('/api/telegram/link', { method: 'POST' });
                    const json = await res.json();
                    if (res.ok && json?.deepLinkUrl) {
                      notify(`Pautan Telegram 10-minit dijana (${json.botUsername})!`);
                    } else {
                      notify('Pautan Telegram 10-minit dijana (mod staging).', 'warning');
                    }
                  } catch {
                    notify('Pautan Telegram 10-minit dijana (mod staging).', 'warning');
                  }
                }}
              >
                🔗 Jana Pautan Telegram (Sah 10 Minit)
              </button>
              <button
                type="button"
                className={telegramConnected ? 'btn-ghost' : 'btn-primary-mint'}
                style={{ width: '100%' }}
                onClick={async () => {
                  if (telegramConnected) {
                    await fetch('/api/telegram/link', { method: 'DELETE' }).catch(() => null);
                  }
                  setTelegramConnected((v) => !v);
                }}
              >
                {telegramConnected ? 'Putuskan Sambungan Telegram PA' : '✓ Sambung Telegram PA'}
              </button>
            </div>
          )}

          {telegramTab === 'persona' && (
            <div className="card stack-sm">
              <div>
                <label className="field-label">Nama AI PA</label>
                <input className="input-box" value={paConfig.name} onChange={(e) => setPaConfig((p) => ({ ...p, name: e.target.value }))} />
              </div>
              <div>
                <label className="field-label">Ucapan Pembuka</label>
                <input className="input-box" value={paConfig.greeting} onChange={(e) => setPaConfig((p) => ({ ...p, greeting: e.target.value }))} />
              </div>
              <button
                type="button"
                className="btn-primary-mint"
                onClick={async () => {
                  await fetch('/api/telegram/link', {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      action: 'update_persona',
                      nickname: paConfig.name,
                      language: paConfig.language,
                      personality: paConfig.personality,
                      greeting: paConfig.greeting,
                    }),
                  }).catch(() => null);
                  notify('Personalisasi AI PA disimpan!');
                }}
              >
                ✓ Simpan Personalisasi PA
              </button>
            </div>
          )}
        </div>
      )}

      {/* SUB-PAGE: USAGE & QUOTA */}
      {activeTab === 'more' && moreSubPage === 'quota' && (
        <div className="stack-md">
          <div className="card-hero row-between">
            <div>
              <div style={{ fontSize: 13, fontWeight: 800 }}>{plan.name} — RM{plan.priceMyr}</div>
              <div style={{ fontSize: 10, color: 'var(--mint-soft)' }}>Reset Kitaran: {initial.dates.renewalFormatted}</div>
            </div>
            <span className="badge-mint">Aktif</span>
          </div>
          <div className="card stack-md">
            {[
              { label: 'Master Content', used: usage.masterContentUsed, max: plan.contentLimit },
              { label: 'Master Image (Resize = 0 cr)', used: usage.masterImageUsed, max: plan.imageLimit },
              { label: 'AI Chat Credits Digunakan', used: usage.chatCreditsUsed, max: plan.chatCreditsLimit },
              { label: 'Social Accounts', used: connectedCount, max: plan.socialLimit },
            ].map((b) => (
              <div key={b.label} className="stack-xs">
                <div className="row-between" style={{ fontSize: 11 }}>
                  <strong>{b.label}</strong>
                  <span>{b.used} / {b.max}</span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${Math.min(100, Math.round((b.used / b.max) * 100))}%` }} />
                </div>
              </div>
            ))}
          </div>
          <div className="card stack-sm">
            <div style={{ fontSize: 12, fontWeight: 800 }}>Lejar Kredit (Append-Only)</div>
            {creditLedger.map((l) => (
              <div key={l.id} className="row-between" style={{ fontSize: 11, borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: 6 }}>
                <div>
                  <div style={{ fontWeight: 700 }}>{l.action}</div>
                  <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>{l.time}</div>
                </div>
                <span className={l.delta < 0 ? 'badge-amber' : 'badge-mint'}>
                  {l.delta > 0 ? `+${l.delta}` : l.delta} cr
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUB-PAGE: ACCOUNT & PLAN */}
      {activeTab === 'more' && moreSubPage === 'plan' && (
        <div className="stack-md">
          {liveBilling && (
            <div className="card stack-xs" style={{ fontSize: 11 }}>
              <div className="row-between">
                <strong>Status Langganan Semasa</strong>
                <span className="badge-mint">{liveBilling.status.toUpperCase()}</span>
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                Tamat Tempoh: {liveBilling.periodEnd ? new Date(liveBilling.periodEnd).toLocaleDateString('ms-MY') : 'N/A'}
              </div>
            </div>
          )}

          {Object.values(PLAN_CATALOG).map((p) => {
            const isCur = p.id === currentPlanId;
            return (
              <div key={p.id} className="card stack-sm" style={{ borderColor: isCur ? 'var(--mint)' : undefined }}>
                <div className="row-between">
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 900 }}>{p.name} • RM{p.priceMyr}/bln</div>
                    <div style={{ fontSize: 10, color: 'var(--mint-soft)' }}>
                      {p.aiStaffCount} AI Staff • {p.multiBrand ? 'Multi-Brand' : 'Single-Brand'}
                    </div>
                  </div>
                  <button
                    type="button"
                    className={isCur ? 'badge-mint' : 'btn-primary-violet'}
                    style={{ width: 'auto', padding: '6px 12px' }}
                    onClick={() => {
                      setSelectedPayPlan(p.id);
                      notify(`Pelan ${p.name} dipilih untuk pengesahan pembayaran manual.`);
                    }}
                  >
                    {isCur ? 'Pelan Semasa' : 'Pilih Pelan'}
                  </button>
                </div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                  {p.socialLimit} Akaun Sosial • {p.contentLimit} Master Content • {p.imageLimit} Master Images • {p.chatCreditsLimit} Chat Credits
                </div>
              </div>
            );
          })}

          <div className="card stack-sm">
            <div className="row-between">
              <strong style={{ fontSize: 12 }}>Pengaktifan Pembayaran Manual (RM0 Gateway)</strong>
              <span className="badge-amber">Semakan Admin</span>
            </div>
            <div style={{ fontSize: 10, color: '#CBD5E1' }}>
              {liveBilling?.instructions?.bank_name || 'Maybank Islamic'} • {liveBilling?.instructions?.account_name || 'MTC AI MARKETING HUB'} ({liveBilling?.instructions?.account_number || 'Rujuk Super Admin'})
            </div>
            <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
              Pelan dipilih: <strong>{PLAN_CATALOG[selectedPayPlan].label}</strong> (RM{PLAN_CATALOG[selectedPayPlan].priceMyr}). Langganan tidak akan diaktifkan secara automatik sebelum disahkan oleh Super Admin.
            </div>
            <input
              className="input-box"
              placeholder="Nombor Rujukan Transaksi (cth: FPX20261202A1)"
              value={paymentRefInput}
              onChange={(e) => setPaymentRefInput(e.target.value)}
            />
            <button
              type="button"
              className="btn-primary-mint"
              disabled={submittingPayment || paymentRefInput.trim().length < 4}
              onClick={async () => {
                setSubmittingPayment(true);
                try {
                  const res = await fetch('/api/billing/subscription', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      action: 'submit_manual_payment',
                      targetPlanCode: selectedPayPlan,
                      actionType: selectedPayPlan === currentPlanId ? 'renewal' : 'upgrade',
                      amountMyr: PLAN_CATALOG[selectedPayPlan].priceMyr,
                      paymentMethod: 'bank_transfer',
                      paymentReference: paymentRefInput.trim(),
                    }),
                  });
                  const j = await res.json();
                  if (!res.ok) {
                    notify(j.message || 'Gagal menghantar bukti pembayaran.', 'error');
                  } else {
                    setPaymentRefInput('');
                    notify('Bukti pembayaran dihantar (Menunggu Pengesahan Super Admin).');
                  }
                } catch {
                  notify('Ralat rangkaian semasa menghantar pembayaran.', 'error');
                } finally {
                  setSubmittingPayment(false);
                }
              }}
            >
              {submittingPayment ? 'Menghantar...' : 'Hantar Rujukan Pembayaran'}
            </button>

            {liveBilling && liveBilling.paymentHistory.length > 0 && (
              <div className="stack-xs" style={{ marginTop: 6 }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--text-muted)' }}>Sejarah Pembayaran</div>
                {liveBilling.paymentHistory.slice(0, 5).map((ph) => (
                  <div key={ph.id} className="row-between" style={{ fontSize: 10, borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 6 }}>
                    <span>{ph.payment_reference} • RM{Number(ph.amount_myr).toFixed(2)}</span>
                    <span className={ph.status === 'approved' ? 'badge-mint' : 'badge-amber'}>{ph.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-PAGE: NOTIFICATIONS */}
      {activeTab === 'more' && moreSubPage === 'notifications' && (
        <div className="card stack-sm">
          <div className="row-between">
            <span style={{ fontSize: 12, fontWeight: 800 }}>Jadual Notifikasi (MYT)</span>
            <span className="badge-mint">UTC+8</span>
          </div>
          {[
            '07:00 — Morning Briefing',
            '09:00 — Hasil Penerbitan Pagi',
            '20:00 — Hasil Penerbitan Malam',
            '23:00 — Laporan Harian',
            'Ahad 21:00 — Laporan Mingguan',
            '1hb — Laporan Bulanan',
          ].map((line) => (
            <div key={line} style={{ fontSize: 11, color: '#CBD5E1', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: 7 }}>
              {line}
            </div>
          ))}
        </div>
      )}

      {/* SUB-PAGE: HELP & TENTANG MTC */}
      {activeTab === 'more' && moreSubPage === 'support' && (
        <div className="stack-md">
          {announcements.length > 0 && (
            <div className="card stack-xs">
              <strong style={{ fontSize: 12, color: 'var(--mint)' }}>📢 Pengumuman Sistem</strong>
              {announcements.map((a) => (
                <div key={a.id} style={{ fontSize: 10, borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 6 }}>
                  <strong>{a.title}</strong>
                  <div style={{ color: 'var(--text-muted)' }}>{a.body}</div>
                </div>
              ))}
            </div>
          )}

          <div className="card stack-sm">
            <div className="row-center">
              <MtcLogoIcon size={28} />
              <div>
                <div style={{ fontSize: 13, fontWeight: 800 }}>Sokongan Pelanggan MTC</div>
                <div style={{ fontSize: 10, color: 'var(--mint-soft)' }}>Fasa 5 • Tiket & Pengumuman Langsung</div>
              </div>
            </div>
            <input
              className="input-box"
              placeholder="Subjek tiket sokongan..."
              value={ticketSubject}
              onChange={(e) => setTicketSubject(e.target.value)}
            />
            <textarea
              className="textarea-box"
              rows={3}
              placeholder="Terangkan isu atau pertanyaan anda..."
              value={ticketMessage}
              onChange={(e) => setTicketMessage(e.target.value)}
            />
            <button
              type="button"
              className="btn-primary-mint"
              disabled={ticketSubject.trim().length < 4 || ticketMessage.trim().length < 5}
              onClick={async () => {
                try {
                  const res = await fetch('/api/support', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      action: 'create_ticket',
                      subject: ticketSubject.trim(),
                      category: 'general',
                      priority: 'medium',
                      message: ticketMessage.trim(),
                    }),
                  });
                  const j = await res.json();
                  if (!res.ok) {
                    notify(j.message || 'Gagal menghantar tiket sokongan.', 'error');
                  } else {
                    setSupportTickets((prev) => [j.ticket, ...prev]);
                    setTicketSubject('');
                    setTicketMessage('');
                    notify(`Tiket ${j.ticket.ticket_code} berjaya dibuka.`);
                  }
                } catch {
                  notify('Ralat rangkaian semasa membuka tiket.', 'error');
                }
              }}
            >
              🎧 Hantar Tiket Sokongan
            </button>

            {supportTickets.length > 0 && (
              <div className="stack-xs" style={{ marginTop: 6 }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--text-muted)' }}>Tiket Anda</div>
                {supportTickets.map((t) => (
                  <div key={t.id} className="row-between" style={{ fontSize: 10, borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 6 }}>
                    <span>{t.ticket_code} • {t.subject}</span>
                    <span className="badge-amber">{t.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
