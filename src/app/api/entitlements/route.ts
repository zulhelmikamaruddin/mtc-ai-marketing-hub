import { NextResponse } from 'next/server';
import { PLAN_CATALOG } from '@/lib/entitlements/plans';

export async function GET() {
  return NextResponse.json({
    source: 'server-entitlement-catalog',
    plans: Object.values(PLAN_CATALOG),
  });
}
