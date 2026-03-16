import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/auth';
import { User } from '@/types/user';
import { updateVacancy } from '@/services/vacancy-service';
import { vacancyUpdateSchema } from '@/utils/validation-utils';
import { z } from 'zod';
import { db } from '@/lib/firebase-admin';

const bulkUpdateSchema = z.array(
  z.object({
    vacancyId: z.string(),
    status: vacancyUpdateSchema.shape.status,
    notes: vacancyUpdateSchema.shape.notes,
  })
);

async function handler(req: NextRequest, user: User) {
  try {
    const body = await req.json();
    const parsed = bulkUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: 'INVALID_INPUT', message: 'Invalid payload format' }, { status: 400 });
    }

    const updates = parsed.data;
    const results: string[] = [];
    const errors: { id: string; error: string }[] = [];

    // Process sequentially for simplicity and RBAC checks, could be optimized with Promise.all
    for (const update of updates) {
      try {
        if (user.role === 'principal') {
          const vacancyDoc = await db.collection('vacancies').doc(update.vacancyId).get();
          if (!vacancyDoc.exists || vacancyDoc.data()?.branchId !== user.branchId) {
            errors.push({ id: update.vacancyId, error: 'Not found or forbidden' });
            continue;
          }
        }
        
        await updateVacancy(update.vacancyId, { status: update.status, notes: update.notes }, user.userId);
        results.push(update.vacancyId);
      } catch (err: any) {
        errors.push({ id: update.vacancyId, error: err.message });
      }
    }

    return NextResponse.json({
      data: {
        successCount: results.length,
        errorCount: errors.length,
        successfulUpdates: results,
        errors,
      }
    });

  } catch (error: any) {
    return NextResponse.json({ error: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}

export const POST = withAuth(handler);
