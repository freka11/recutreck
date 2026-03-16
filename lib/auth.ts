import { NextRequest, NextResponse } from 'next/server';
import { auth, db } from './firebase-admin';
import { User, Role } from '@/types/user';

export async function verifyToken(req: NextRequest) {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('Missing or invalid Authorization header');
  }

  const token = authHeader.split('Bearer ')[1];
  try {
    const decodedToken = await auth.verifyIdToken(token);
    return decodedToken;
  } catch (error) {
    throw new Error('Invalid or expired token');
  }
}

export async function getCurrentUser(req: NextRequest): Promise<User> {
  const decodedToken = await verifyToken(req);
  const uid = decodedToken.uid;

  const userDoc = await db.collection('users').doc(uid).get();
  if (!userDoc.exists) {
    throw new Error('User record not found');
  }

  const userData = userDoc.data() as User;
  if (userData.status !== 'active') {
    throw new Error('User account is inactive');
  }

  return userData;
}

// Wrapper for creating authorized route handlers
export function withAuth(
  handler: (req: NextRequest, user: User, ...args: any[]) => Promise<NextResponse> | NextResponse
) {
  return async (req: NextRequest, ...args: any[]) => {
    try {
      const user = await getCurrentUser(req);
      return await handler(req, user, ...args);
    } catch (error: any) {
      return NextResponse.json({ error: 'UNAUTHORIZED', message: error.message }, { status: 401 });
    }
  };
}

export function withRole(
  allowedRoles: Role[],
  handler: (req: NextRequest, user: User, ...args: any[]) => Promise<NextResponse> | NextResponse
) {
  return withAuth(async (req, user, ...args) => {
    if (!allowedRoles.includes(user.role)) {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'You do not have permission to perform this action' },
        { status: 403 }
      );
    }
    return handler(req, user, ...args);
  });
}

