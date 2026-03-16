import { NextRequest, NextResponse } from 'next/server';
import { withRole } from '@/lib/auth';
import { User } from '@/types/user';
import { db } from '@/lib/firebase-admin';
import { createNotification } from '@/services/notification-service';

async function handler(req: NextRequest, user: User) {
  try {
    const body = await req.json();
    const { title, message, severity = 'info' } = body;

    if (!title || !message) {
      return NextResponse.json({ error: 'INVALID_INPUT', message: 'Title and message are required' }, { status: 400 });
    }

    // Broadcast announcement to all active users
    const usersSnapshot = await db.collection('users').where('status', '==', 'active').get();
    
    let count = 0;
    const batch = db.batch();

    usersSnapshot.docs.forEach(doc => {
      const notifRef = db.collection('notifications').doc();
      batch.set(notifRef, {
        notificationId: notifRef.id,
        userId: doc.id, // User ID
        title,
        message,
        severity,
        read: false,
        createdAt: Date.now(),
      });
      count++;
    });

    if (count > 0) {
      await batch.commit();
    }

    // Log the event
    await db.collection('audit_logs').add({
      userId: user.userId,
      action: 'system_announcement_created',
      targetType: 'system',
      targetId: 'announcement',
      timestamp: Date.now(),
      metadata: { title, severity, targetCount: count }
    });

    return NextResponse.json({ data: { message: `Announcement broadcasted to ${count} users.` } });
  } catch (error: any) {
    return NextResponse.json({ error: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}

// Only admin roles can broadcast announcements
export const POST = withRole(['super_admin', 'admin'], handler);
