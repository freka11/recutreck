import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/auth';
import { User } from '@/types/user';
import { db } from '@/lib/firebase-admin';

async function handler(req: NextRequest, user: User, { params }: { params: { id: string } }) {
  try {
    const vacancyId = params.id;

    // RBAC: Principals can only view history for vacancies in their branch
    const vacancyDoc = await db.collection('vacancies').doc(vacancyId).get();
    if (!vacancyDoc.exists) {
      return NextResponse.json({ error: 'NOT_FOUND', message: 'Vacancy not found' }, { status: 404 });
    }

    if (user.role === 'principal' && vacancyDoc.data()?.branchId !== user.branchId) {
      return NextResponse.json({ error: 'FORBIDDEN', message: 'Access denied' }, { status: 403 });
    }

    // Fetch history from audit logs
    const historySnapshot = await db.collection('audit_logs')
      .where('targetType', '==', 'vacancy')
      .where('targetId', '==', vacancyId)
      .orderBy('timestamp', 'desc')
      .get();

    const history = historySnapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        status: data.metadata?.status || 'unknown',
        notes: data.metadata?.notes || '',
        updatedBy: data.userId,
        timestamp: data.timestamp,
      };
    });

    return NextResponse.json({ data: history });
  } catch (error: any) {
    return NextResponse.json({ error: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}

export const GET = withAuth(handler);
