import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/auth';
import { User } from '@/types/user';

async function handler(req: NextRequest, user: User) {
  // Return user info attached by middleware
  return NextResponse.json({
    data: {
      userId: user.userId,
      email: user.email,
      role: user.role,
      branchId: user.branchId,
      status: user.status,
    },
  });
}

export const GET = withAuth(handler);
