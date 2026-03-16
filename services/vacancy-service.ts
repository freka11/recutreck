import { db } from '@/lib/firebase-admin';
import { VacancyStatus } from '@/types/vacancy';

export async function getVacancies(branchId?: string, status?: VacancyStatus) {
  let query: FirebaseFirestore.Query = db.collection('vacancies');
  
  if (branchId) query = query.where('branchId', '==', branchId);
  if (status) query = query.where('status', '==', status);

  const snapshot = await query.get();
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

export async function updateVacancy(
  vacancyId: string, 
  data: { status: VacancyStatus, notes?: string }, 
  userId: string
) {
  const vacancyRef = db.collection('vacancies').doc(vacancyId);
  const doc = await vacancyRef.get();
  
  if (!doc.exists) throw new Error('Vacancy not found');

  const oldData = doc.data() as any;
  const previousStatus = oldData.status;

  const updateData = {
    ...data,
    updatedAt: Date.now(),
    updatedBy: userId,
  };

  await vacancyRef.update(updateData);
  
  // Log the update
  await db.collection('audit_logs').add({
    userId,
    action: 'vacancy_update',
    targetType: 'vacancy',
    targetId: vacancyId,
    timestamp: Date.now(),
    metadata: data
  });

  // Structured vacancy lifecycle event
  if (data.status && data.status !== previousStatus) {
    let eventType = 'vacancy_status_changed';
    if (data.status === 'new_hire' || data.status === 'retained') eventType = 'vacancy_filled';
    else if (previousStatus !== 'pending' && data.status === 'pending') eventType = 'vacancy_reopened';

    await db.collection('vacancy_events').add({
      eventType,
      vacancyId,
      branchId: oldData.branchId,
      positionId: oldData.positionId,
      previousStatus,
      newStatus: data.status,
      timestamp: Date.now(),
      userId,
      notes: data.notes || ''
    });

    // Update global precomputed analytics
    await updatePrecomputedAnalytics(oldData.branchId, previousStatus, data.status);
  }

  return { id: vacancyId, ...oldData, ...updateData };
}

async function updatePrecomputedAnalytics(branchId: string, oldStatus: string, newStatus: string) {
  const analyticsRef = db.collection('analytics_summary').doc('global');
  
  await db.runTransaction(async (transaction) => {
    const doc = await transaction.get(analyticsRef);
    let summaryData = doc.data() || {
      totalPositions: 0,
      filledPositions: 0,
      pendingPositions: 0,
      branchFillRates: {}
    };

    // Adjust global counters
    if (oldStatus === 'pending' && newStatus !== 'pending') {
      summaryData.pendingPositions = Math.max(0, (summaryData.pendingPositions || 0) - 1);
      summaryData.filledPositions = (summaryData.filledPositions || 0) + 1;
    } else if (oldStatus !== 'pending' && newStatus === 'pending') {
      summaryData.pendingPositions = (summaryData.pendingPositions || 0) + 1;
      summaryData.filledPositions = Math.max(0, (summaryData.filledPositions || 0) - 1);
    }

    // Branch specific logic
    if (!summaryData.branchFillRates) summaryData.branchFillRates = {};
    if (!summaryData.branchFillRates[branchId]) {
      summaryData.branchFillRates[branchId] = { total: 0, filled: 0, pending: 0 };
    }

    const branchData = summaryData.branchFillRates[branchId];
    if (oldStatus === 'pending' && newStatus !== 'pending') {
      branchData.pending = Math.max(0, (branchData.pending || 0) - 1);
      branchData.filled = (branchData.filled || 0) + 1;
    } else if (oldStatus !== 'pending' && newStatus === 'pending') {
      branchData.pending = (branchData.pending || 0) + 1;
      branchData.filled = Math.max(0, (branchData.filled || 0) - 1);
    }
    
    // Recalculate rate
    if (branchData.total > 0) {
      branchData.fillRate = Math.round((branchData.filled / branchData.total) * 100);
    }

    transaction.set(analyticsRef, summaryData, { merge: true });
  });
}
