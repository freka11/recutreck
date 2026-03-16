import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/auth';
import { User } from '@/types/user';
import { db } from '@/lib/firebase-admin';

async function handler(req: NextRequest, user: User) {
  try {
    const url = new URL(req.url);
    const unreadOnly = url.searchParams.get('unread') === 'true';

    let query: FirebaseFirestore.Query = db.collection('notifications')
      .where('userId', '==', user.userId)
      .orderBy('createdAt', 'desc')
      .limit(50);

    const snapshot = await query.get();
    
    let notifications = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    if (unreadOnly) {
      notifications = notifications.filter((n: any) => !n.read);
    }

    return NextResponse.json({ data: notifications });
  } catch (error: any) {
    return NextResponse.json({ error: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}

// Any authenticated user can view their notifications
export const GET = withAuth(handler);
