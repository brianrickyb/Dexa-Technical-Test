/** Mirrors the API gateway response DTOs (see Swagger at /api/docs). */

export const Role = {
  EMPLOYEE: 'EMPLOYEE',
  HR_ADMIN: 'HR_ADMIN',
} as const;
export type Role = (typeof Role)[keyof typeof Role];

export const ROLE_LABELS: Record<Role, string> = {
  EMPLOYEE: 'Employee',
  HR_ADMIN: 'HR admin',
};

export interface AuthUser {
  id: string;
  employeeId: string;
  email: string;
  role: Role;
}

export interface LoginResponse {
  accessToken: string;
  tokenType: 'Bearer';
  /** Seconds. */
  expiresIn: number;
  user: AuthUser;
}

export interface MyEmployeeProfile {
  employeeCode: string;
  fullName: string;
  department: string;
  position: string;
  phone: string | null;
  joinDate: string;
}

export interface Me extends AuthUser {
  employee: MyEmployeeProfile | null;
}

export interface PageMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export interface Paginated<T> {
  items: T[];
  meta: PageMeta;
}

export interface ApiErrorBody {
  statusCode: number;
  error: string;
  message: string | string[];
  path?: string;
  timestamp?: string;
}
