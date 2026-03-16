import { NextRequest, NextResponse } from 'next/server';
import { withRole } from '@/lib/auth';
import { User } from '@/types/user';
import { getTeachingVsNonTeachingTrend } from '@/services/dashboard-service';

async function handler(req: NextRequest, user: User) {
  try {
    const data = await getTeachingVsNonTeachingTrend();
    return NextResponse.json({ data });
  } catch (error: any) {
    return NextResponse.json({ error: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}

export const GET = withRole(['super_admin', 'admin', 'agm', 'rnd'], handler);
