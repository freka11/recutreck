import { NextRequest, NextResponse } from 'next/server';
import { withRole } from '@/lib/auth';
import { User } from '@/types/user';
import { db } from '@/lib/firebase-admin';

async function handler(req: NextRequest, user: User, { params }: { params: { id: string } }) {
  try {
    const branchId = params.id;
    const body = await req.json();

    const branchRef = db.collection('branches').doc(branchId);
    if (!(await branchRef.get()).exists) {
      return NextResponse.json({ error: 'NOT_FOUND', message: 'Branch not found' }, { status: 404 });
    }

    // Only allow updating specific fields
    const updates: any = {};
    if (body.branchName !== undefined) updates.branchName = body.branchName;
    if (body.region !== undefined) updates.region = body.region;
    if (body.principalId !== undefined) updates.principalId = body.principalId;

    await branchRef.update(updates);

    await db.collection('audit_logs').add({
      userId: user.userId,
      action: 'branch_update',
      targetType: 'branch',
      targetId: branchId,
      timestamp: Date.now(),
      metadata: updates
    });

    return NextResponse.json({ data: { id: branchId, ...updates } });
  } catch (error: any) {
    return NextResponse.json({ error: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}

export const PATCH = withRole(['super_admin', 'admin'], handler);
