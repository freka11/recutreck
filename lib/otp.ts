import crypto from 'crypto';

export function generateOTP(): string {
  // Generate a random 6-digit OTP
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export function hashOTP(otp: string): string {
  return crypto.createHash('sha256').update(otp).digest('hex');
}

export function isValidOTP(otp: string, hash: string): boolean {
  return hashOTP(otp) === hash;
}
