import { NextRequest, NextResponse } from 'next/server';
import { withRole } from '@/lib/auth';
import { User } from '@/types/user';
import { getAuditLogs } from '@/services/admin-service';

async function handler(req: NextRequest, user: User) {
  try {
    const url = new URL(req.url);
    const userId = url.searchParams.get('userId') || undefined;
    const action = url.searchParams.get('action') || undefined;
    
    // Limit to 100 max
    const logs = await getAuditLogs({ userId, action, limit: 100 });
    return NextResponse.json({ data: logs });
  } catch (error: any) {
    return NextResponse.json({ error: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}

// Only super admin has full access to audit logs
export const GET = withRole(['super_admin', 'admin'], handler);
