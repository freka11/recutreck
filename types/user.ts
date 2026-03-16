export type Role = 'super_admin' | 'admin' | 'agm' | 'rnd' | 'principal';

export interface User {
  userId: string;
  email: string;
  role: Role;
  branchId?: string | null; // Null for leadership roles
  status: 'active' | 'inactive';
  createdAt: number | Date;
}

export interface OTPRecord {
  email: string;
  otpHash: string;
  expiresAt: number;
  createdAt: number;
}
