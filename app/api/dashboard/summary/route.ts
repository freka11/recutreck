import { NextRequest, NextResponse } from 'next/server';
import { withRole } from '@/lib/auth';
import { User } from '@/types/user';
import { getDashboardSummary } from '@/services/dashboard-service';

async function handler(req: NextRequest, user: User) {
  try {
    const summary = await getDashboardSummary();
    return NextResponse.json({ data: summary });
  } catch (error: any) {
    return NextResponse.json({ error: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}

// Only leadership and admins can view the global dashboard summary
export const GET = withRole(['super_admin', 'admin', 'agm', 'rnd'], handler);
