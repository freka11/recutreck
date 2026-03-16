import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/auth';
import { User } from '@/types/user';
import { getBranchById } from '@/services/branch-service';

async function handler(req: NextRequest, user: User, { params }: { params: { id: string } }) {
  try {
    const branchId = params.id;

    if (user.role === 'principal' && user.branchId !== branchId) {
      return NextResponse.json({ error: 'FORBIDDEN', message: 'You can only view your own branch' }, { status: 403 });
    }

    const branch = await getBranchById(branchId);
    if (!branch) {
      return NextResponse.json({ error: 'NOT_FOUND', message: 'Branch not found' }, { status: 404 });
    }

    return NextResponse.json({ data: branch });
  } catch (error: any) {
    return NextResponse.json({ error: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}

export const GET = withAuth(handler);
