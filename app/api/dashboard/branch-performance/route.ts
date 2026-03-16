import { NextRequest, NextResponse } from 'next/server';
import { withRole } from '@/lib/auth';
import { User } from '@/types/user';
import { getBranchPerformance } from '@/services/dashboard-service';

async function handler(req: NextRequest, user: User) {
  try {
    const data = await getBranchPerformance();
    return NextResponse.json({ data });
  } catch (error: any) {
    return NextResponse.json({ error: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}

// Only leadership and admins can view branch performance
export const GET = withRole(['super_admin', 'admin', 'agm', 'rnd'], handler);
