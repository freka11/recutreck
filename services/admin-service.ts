import { db, auth } from '@/lib/firebase-admin';
import { User, Role } from '@/types/user';

export async function getUsers() {
  const snapshot = await db.collection('users').get();
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

export async function createUser(data: Omit<User, 'userId' | 'createdAt'> & { password?: string }) {
  // If we wanted to create a Firebase Auth user right away:
  /*
  const firebaseUser = await auth.createUser({
    email: data.email,
    password: data.password || 'TemporaryPassword123!', 
  });
  const uid = firebaseUser.uid;
  */

  // Usually passwordless doesn't need preshared passwords but we might create a user record.
  // Using a generated ID for now, which can map to Firebase Auth later if needed.
  const userRef = db.collection('users').doc();
  const uid = userRef.id;

  const userData: User = {
    userId: uid,
    email: data.email,
    role: data.role,
    branchId: data.branchId || null,
    status: data.status || 'active',
    createdAt: Date.now(),
  };

  await userRef.set(userData);
  return userData;
}

export async function getAuditLogs(filters?: { userId?: string, action?: string, limit?: number }) {
  let query: FirebaseFirestore.Query = db.collection('audit_logs').orderBy('timestamp', 'desc');

  if (filters?.userId) query = query.where('userId', '==', filters.userId);
  if (filters?.action) query = query.where('action', '==', filters.action);
  
  const limit = filters?.limit || 50;
  query = query.limit(limit);

  const snapshot = await query.get();
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}
