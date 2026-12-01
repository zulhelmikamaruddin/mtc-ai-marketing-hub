import { NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/supabase/client';

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: 'mtc-ai-marketing-hub',
    phase: 'phase-1-foundation',
    environment: process.env.NEXT_PUBLIC_APP_ENV || 'staging',
    supabaseConfigured: isSupabaseConfigured(),
    livePublishingEnabled: false,
    workerHostPlanned: 'railway-phase-3',
    timestampUtc: new Date().toISOString(),
  });
}
