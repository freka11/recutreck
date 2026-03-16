import { NextRequest, NextResponse } from 'next/server';
import { withRole } from '@/lib/auth';
import { User } from '@/types/user';
import { getUsers, createUser } from '@/services/admin-service';
import { db } from '@/lib/firebase-admin';

async function getHandler(req: NextRequest, user: User) {
  try {
    const users = await getUsers();
    return NextResponse.json({ data: users });
  } catch (error: any) {
    return NextResponse.json({ error: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}

async function postHandler(req: NextRequest, user: User) {
  try {
    const body = await req.json();
    // Simplified validation. In real app, use Zod.
    if (!body.email || !body.role) {
      return NextResponse.json({ error: 'INVALID_INPUT', message: 'Email and role are required' }, { status: 400 });
    }

    const newUser = await createUser(body);
    
    // Log creation
    await db.collection('audit_logs').add({
      userId: user.userId,
      action: 'user_created',
      targetType: 'user',
      targetId: newUser.userId,
      timestamp: Date.now(),
      metadata: { role: newUser.role }
    });

    return NextResponse.json({ data: newUser });
  } catch (error: any) {
    return NextResponse.json({ error: 'INTERNAL_ERROR', message: error.message }, { status: 500 });
  }
}

export const GET = withRole(['super_admin', 'admin'], getHandler);
export const POST = withRole(['super_admin', 'admin'], postHandler);
