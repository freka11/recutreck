import { z } from 'zod';

export const emailSchema = z.object({
  email: z.string().email('Invalid email address'),
});

export const verifyOtpSchema = z.object({
  email: z.string().email('Invalid email address'),
  otp: z.string().length(6, 'OTP must be 6 digits'),
});

export const vacancyUpdateSchema = z.object({
  status: z.enum(['retained', 'new_hire', 'pending'] as const),
  notes: z.string().optional(),
});
