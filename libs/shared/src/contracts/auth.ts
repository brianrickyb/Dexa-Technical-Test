import type { Role } from '../enums/role.enum.js';

/** The authenticated principal, as returned by auth-service and attached to gateway requests. */
export interface AuthUser {
  id: string;
  employeeId: string;
  email: string;
  role: Role;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface LoginResult {
  accessToken: string;
  tokenType: 'Bearer';
  /** Token lifetime in seconds. */
  expiresIn: number;
  user: AuthUser;
}

export interface VerifyTokenPayload {
  token: string;
}

/** A login account as other services see it (never includes the password hash). */
export interface UserAccount {
  id: string;
  employeeId: string;
  email: string;
  role: Role;
  isActive: boolean;
  lastLoginAt: string | null;
}

export interface CreateUserPayload {
  employeeId: string;
  email: string;
  password: string;
  role: Role;
}

export interface UpdateUserPayload {
  employeeId: string;
  email?: string;
  role?: Role;
  /** New password (HR reset). */
  password?: string;
}

export interface SetUserStatusPayload {
  employeeId: string;
  isActive: boolean;
}
