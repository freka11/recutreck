import { NextRequest, NextResponse } from 'next/server';
import { auth, db } from '@/lib/firebase-admin';
import { verifyOtpSchema } from '@/utils/validation-utils';
import { isValidOTP } from '@/lib/otp';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = verifyOtpSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'INVALID_INPUT', message: 'Invalid email or OTP format' },
        { status: 400 }
      );
    }

    const { email, otp } = parsed.data;

    // Fetch OTP session
    const otpSessionDoc = await db.collection('otp_sessions').doc(email).get();

    if (!otpSessionDoc.exists) {
      return NextResponse.json(
        { error: 'OTP_EXPIRED', message: 'OTP is expired or invalid' },
        { status: 400 }
      );
    }

    const sessionData = otpSessionDoc.data()!;
    
    // Check expiration
    if (Date.now() > sessionData.expiresAt) {
      await db.collection('otp_sessions').doc(email).delete();
      return NextResponse.json(
        { error: 'OTP_EXPIRED', message: 'OTP is expired' },
        { status: 400 }
      );
    }

    // Validate OTP hash
    if (!isValidOTP(otp, sessionData.otpHash)) {
      return NextResponse.json(
        { error: 'INVALID_OTP', message: 'Incorrect OTP' },
        { status: 400 }
      );
    }

    // OTP is valid. Retrieve user
    const usersSnapshot = await db.collection('users').where('email', '==', email).limit(1).get();
    
    if (usersSnapshot.empty) {
      return NextResponse.json(
        { error: 'USER_NOT_FOUND', message: 'User not found in system' },
        { status: 404 }
      );
    }

    const userDoc = usersSnapshot.docs[0];
    const userUid = userDoc.id; // Usually we map firebase auth UID to userDoc.id

    // Ensure Firebase auth user exists or create one
    let firebaseUser;
    try {
      firebaseUser = await auth.getUserByEmail(email);
    } catch (e: any) {
      if (e.code === 'auth/user-not-found') {
        firebaseUser = await auth.createUser({
          uid: userUid,
          email,
          emailVerified: true,
        });
      } else {
        throw e;
      }
    }

    // Create custom token
    const customToken = await auth.createCustomToken(firebaseUser.uid, {
      role: userDoc.data().role,
    });

    // Delete the used OTP session
    await db.collection('otp_sessions').doc(email).delete();

    // Log the successful login action
    await db.collection('audit_logs').add({
      userId: userUid,
      action: 'user_login',
      targetType: 'system',
      targetId: 'login',
      timestamp: Date.now(),
      metadata: { method: 'otp' },
    });

    return NextResponse.json({
      message: 'Authentication successful',
      token: customToken,
    });
  } catch (error) {
    console.error('Verify OTP Error:', error);
    return NextResponse.json(
      { error: 'INTERNAL_ERROR', message: 'Authentication failed' },
      { status: 500 }
    );
  }
}
