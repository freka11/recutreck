import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/auth';
import { User } from '@/types/user';
import { updateVacancy } from '@/services/vacancy-service';
import { vacancyUpdateSchema } from '@/utils/validation-utils';
import { db } from '@/lib/firebase-admin';

async function patchHandler(req: NextRequest, user: User, { params }: { params: { id: string } }) {
  try {
    const vacancyId = params.id;
    const body = await req.json();
    
    // Validate request body
    const parsed = vacancyUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'INVALID_INPUT', message: parsed.error.issues[0].message }, { status: 400 });
    }

    // RBAC for principals
    if (user.role === 'principal') {
      const vacancyDoc = await db.collection('vacancies').doc(vacancyId).get();
      if (!vacancyDoc.exists) {
        return NextResponse.json({ error: 'NOT_FOUND', message: 'Vacancy not found' }, { status: 404 });
      }
      if (vacancyDoc.data()?.branchId !== user.branchId) {
        return NextResponse.json({ error: 'FORBIDDEN', message: 'You can only update vacancies in your own branch' }, { status: 403 });
      }
    }

    const updated = await updateVacancy(vacancyId, parsed.data, user.userId);
    return NextResponse.json({ data: updated });
  } catch (error: any) {
    console.error('Update Vacancy Error:', error);
    if (error.message === 'Vacancy not found') {
      return NextResponse.json({ error: 'NOT_FOUND', message: 'Vacancy not found' }, { status: 404 });
    }
    return NextResponse.json({ error: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}

export const PATCH = withAuth(patchHandler);
