import { db } from '@/lib/firebase-admin';

export interface ReportFilters {
  branchId?: string;
  positionType?: 'teaching' | 'non-teaching';
  status?: string;
  startDate?: number;
  endDate?: number;
}

export async function getFilteredReportData(filters: ReportFilters) {
  let vacanciesQuery: FirebaseFirestore.Query = db.collection('vacancies');

  if (filters.branchId) {
    vacanciesQuery = vacanciesQuery.where('branchId', '==', filters.branchId);
  }
  if (filters.status) {
    vacanciesQuery = vacanciesQuery.where('status', '==', filters.status);
  }

  const vacanciesSnapshot = await vacanciesQuery.get();
  let vacancies = vacanciesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() as any }));

  // Date filtering (done in memory since Firestore can only do inequality on one field)
  if (filters.startDate || filters.endDate) {
    vacancies = vacancies.filter(v => {
      const created = v.createdAt || 0;
      if (filters.startDate && created < filters.startDate) return false;
      if (filters.endDate && created > filters.endDate) return false;
      return true;
    });
  }

  // Join with positions and branches
  const positionsSnapshot = await db.collection('positions').get();
  const branchesSnapshot = await db.collection('branches').get();

  const posMap = new Map();
  positionsSnapshot.docs.forEach(doc => posMap.set(doc.id, doc.data()));

  const branchMap = new Map();
  branchesSnapshot.docs.forEach(doc => branchMap.set(doc.data().branchId, doc.data().branchName));

  const reportData = vacancies.map(v => {
    const pos = posMap.get(v.positionId);
    const branchName = branchMap.get(v.branchId) || v.branchId;
    return {
      ...v,
      branchName,
      positionTitle: pos?.title || 'Unknown',
      positionType: pos?.type || 'Unknown'
    };
  });

  // Filter by position type if specified
  if (filters.positionType) {
    return reportData.filter(item => item.positionType === filters.positionType);
  }

  return reportData;
}
