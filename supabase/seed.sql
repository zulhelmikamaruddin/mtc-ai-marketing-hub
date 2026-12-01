-- ============================================================================
-- MTC AI Marketing Hub — Phase 1 Reference Seed Data (supabase/seed.sql)
-- Contains ONLY official PRD V4.0 plan versions, locked system guardrails,
-- and default system settings. No fake customer identities in production.
-- ============================================================================

INSERT INTO public.plan_versions (
  plan_code, version, display_name, price_myr,
  social_limit, content_limit, image_limit,
  ai_staff_count, included_ai_roles,
  master_image_included, deterministic_resize_included, mandatory_compliance_included,
  chat_credits_limit, multi_brand, advanced_analytics
) VALUES
(
  'starter', 1, 'Starter Plan', 49.00,
  3, 60, 60,
  2, ARRAY['manager', 'copywriter'],
  TRUE, TRUE, TRUE,
  300, FALSE, FALSE
),
(
  'business', 1, 'Business Plan', 99.00,
  10, 120, 120,
  6, ARRAY['manager', 'copywriter', 'designer', 'reviewer', 'analyst', 'strategist'],
  TRUE, TRUE, TRUE,
  900, FALSE, TRUE
),
(
  'agency', 1, 'Agency Plan', 299.00,
  50, 500, 500,
  6, ARRAY['manager', 'copywriter', 'designer', 'reviewer', 'analyst', 'strategist'],
  TRUE, TRUE, TRUE,
  3000, TRUE, TRUE
)
ON CONFLICT (plan_code, version) DO NOTHING;

INSERT INTO public.guardrail_rules (scope, workspace_id, rule_code, description, is_locked) VALUES
('system', NULL, 'ANTI_FRAUD', 'Larangan kandungan penipuan, testimoni palsu atau bukti rekaan.', TRUE),
('system', NULL, 'NO_GUARANTEED_RETURNS', 'Larangan tuntutan keuntungan terjamin atau pulangan kewangan tetap.', TRUE),
('system', NULL, 'NO_UNLICENSED_FINANCIAL_ADVICE', 'Larangan nasihat pelaburan peribadi tanpa lesen atau promosi broker tanpa semakan undang-undang.', TRUE),
('system', NULL, 'MANDATORY_OWNER_APPROVAL', 'Kelulusan eksplisit Workspace Owner wajib sebelum sebarang penerbitan media sosial.', TRUE)
ON CONFLICT DO NOTHING;

INSERT INTO public.system_settings (key, value) VALUES
('emergency_global_pause', '{"enabled": false, "reason": "Initial baseline"}'::jsonb),
('maintenance_mode', '{"enabled": false}'::jsonb),
('ai_budget_caps_myr', '{"daily": 120, "monthly": 2800}'::jsonb)
ON CONFLICT (key) DO NOTHING;
