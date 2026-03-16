import { db } from '@/lib/firebase-admin';

export async function createNotification(userId: string, title: string, message: string, severity: 'info' | 'warning' | 'critical' = 'info') {
  const notificationId = db.collection('notifications').doc().id;
  
  await db.collection('notifications').doc(notificationId).set({
    notificationId,
    userId,
    title,
    message,
    severity,
    read: false,
    createdAt: Date.now(),
  });

  return notificationId;
}

export async function checkSystemAlerts() {
  const vacanciesSnapshot = await db.collection('vacancies').where('status', '==', 'pending').get();
  const branchesSnapshot = await db.collection('branches').get();
  
  const branchPrincipals = new Map();
  branchesSnapshot.docs.forEach(doc => {
    const data = doc.data();
    if (data.principalId) {
      branchPrincipals.set(data.branchId, data.principalId);
    }
  });

  const now = Date.now();
  const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
  let alertsCreated = 0;

  for (const doc of vacanciesSnapshot.docs) {
    const data = doc.data();
    const ageMs = now - (data.createdAt || now);
    
    if (ageMs > THIRTY_DAYS_MS) {
      const principalId = branchPrincipals.get(data.branchId);
      if (principalId) {
        // Send critical alert to principal
        await createNotification(
          principalId,
          'Critical Vacancy Delay',
          `A vacancy (ID: ${doc.id}) has been open for more than 30 days. Immediate action is required.`,
          'critical'
        );
        alertsCreated++;
      }
    }
  }

  return alertsCreated;
}
