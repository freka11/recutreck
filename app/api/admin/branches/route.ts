import { NextRequest, NextResponse } from 'next/server';
import { withRole } from '@/lib/auth';
import { User } from '@/types/user';
import { db } from '@/lib/firebase-admin';

async function handler(req: NextRequest, user: User) {
  try {
    const snapshot = await db.collection('branches').get();
    const branches = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    return NextResponse.json({ data: branches });
  } catch (error: any) {
    return NextResponse.json({ error: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}

export const GET = withRole(['super_admin', 'admin'], handler);
