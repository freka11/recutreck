import { db } from '@/lib/firebase-admin';

export async function getBranches() {
  const snapshot = await db.collection('branches').get();
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

export async function getBranchById(branchId: string) {
  const branchDoc = await db.collection('branches').doc(branchId).get();
  if (!branchDoc.exists) return null;

  const positionsSnapshot = await db.collection('positions').where('branchId', '==', branchId).get();
  const vacanciesSnapshot = await db.collection('vacancies').where('branchId', '==', branchId).get();

  const totalPositions = positionsSnapshot.docs.reduce((sum, doc) => sum + (doc.data().targetCount || 0), 0);
  const pendingVacancies = vacanciesSnapshot.docs.filter(doc => doc.data().status === 'pending').length;

  return {
    id: branchDoc.id,
    ...branchDoc.data(),
    positions: positionsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })),
    vacancies: vacanciesSnapshot.docs.map(doc => {
      const data = doc.data();
      const ageMs = Date.now() - (data.createdAt || Date.now());
      const daysOpen = Math.floor(ageMs / (1000 * 60 * 60 * 24));
      return { id: doc.id, ...data, daysOpen };
    }),
    metrics: {
      totalPositions,
      pendingVacancies,
      filledPositions: totalPositions - pendingVacancies,
      fillRate: totalPositions === 0 ? 0 : Math.round(((totalPositions - pendingVacancies) / totalPositions) * 100),
    }
  };
}
