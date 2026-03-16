import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/auth';
import { User } from '@/types/user';
import { getVacancies } from '@/services/vacancy-service';
import { VacancyStatus } from '@/types/vacancy';

async function getHandler(req: NextRequest, user: User) {
  try {
    const url = new URL(req.url);
    const queryBranchId = url.searchParams.get('branchId');
    const status = url.searchParams.get('status') as VacancyStatus | undefined;

    // RBAC: Principals can only see their own branch
    let requiredBranchId = queryBranchId || undefined;
    if (user.role === 'principal') {
      if (!user.branchId) {
        return NextResponse.json({ error: 'FORBIDDEN', message: 'Principal has no assigned branch' }, { status: 403 });
      }
      requiredBranchId = user.branchId;
    }

    const vacancies = await getVacancies(requiredBranchId, status);
    return NextResponse.json({ data: vacancies });
  } catch (error: any) {
    console.error('Get Vacancies Error:', error);
    return NextResponse.json({ error: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}

export const GET = withAuth(getHandler);
