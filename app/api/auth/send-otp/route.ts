import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase-admin';
import { emailSchema } from '@/utils/validation-utils';
import { generateOTP, hashOTP } from '@/lib/otp';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = emailSchema.safeParse(body);
    
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'INVALID_INPUT', message: 'Invalid email address' },
        { status: 400 }
      );
    }

    const { email } = parsed.data;

    // Check if user exists in the users collection
    const usersSnapshot = await db.collection('users').where('email', '==', email).limit(1).get();
    
    if (usersSnapshot.empty) {
      // Return success anyway to prevent email enumeration, but don't actually send OTP
      return NextResponse.json({ message: 'If the email exists, an OTP has been sent.' });
    }

    const userDoc = usersSnapshot.docs[0];
    const userData = userDoc.data();

    if (userData.status !== 'active') {
      return NextResponse.json(
        { error: 'ACCOUNT_INACTIVE', message: 'Your account is inactive.' },
        { status: 403 }
      );
    }

    // Fetch existing session to check cooldown
    const existingSession = await db.collection('otp_sessions').doc(email).get();
    if (existingSession.exists) {
      const data = existingSession.data();
      if (data && (Date.now() - data.createdAt) < 30000) {
        return NextResponse.json(
          { error: 'TOO_MANY_REQUESTS', message: 'Please wait 30 seconds before requesting a new OTP.' },
          { status: 429 }
        );
      }
    }

    // Generate and hash OTP
    const otp = generateOTP();
    const otpHash = hashOTP(otp);
    const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes from now

    // Store in OTP session
    await db.collection('otp_sessions').doc(email).set({
      email,
      otpHash,
      expiresAt,
      createdAt: Date.now(),
    });

    // In a real application, send the OTP via email provider (e.g., SendGrid/Resend) here.
    // For development, we'll log it.
    console.log(`[DEV OTP] OTP for ${email} is: ${otp}`);

    return NextResponse.json({ message: 'If the email exists, an OTP has been sent.' });
  } catch (error) {
    console.error('Send OTP Error:', error);
    return NextResponse.json(
      { error: 'INTERNAL_ERROR', message: 'Failed to send OTP' },
      { status: 500 }
    );
  }
}
