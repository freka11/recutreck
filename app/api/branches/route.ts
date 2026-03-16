import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/auth';
import { User } from '@/types/user';
import { getBranches } from '@/services/branch-service';

async function handler(req: NextRequest, user: User) {
  try {
    let branches = await getBranches();
    
    // Principals only see their own branch, unless they fetch by ID (which is restricted in the other route anyway)
    if (user.role === 'principal') {
      branches = branches.filter((b: any) => b.id === user.branchId);
    }
    
    return NextResponse.json({ data: branches });
  } catch (error: any) {
    return NextResponse.json({ error: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}

export const GET = withAuth(handler);
