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

export interface AttendanceEmployee {
  id: string;
  employeeCode: string;
  fullName: string;
  department: string;
  /** True if the employee has since been deleted (soft delete). */
  deleted: boolean;
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  /** Jakarta calendar date, YYYY-MM-DD. */
  attendanceDate: string;
  /** ISO instant stamped by the server. */
  clockInAt: string;
  notes: string | null;
  /** Authorized endpoint, e.g. /api/attendance/:id/photo. Needs the bearer token. */
  photoUrl: string;
  employee?: AttendanceEmployee | null;
}

export interface TodayAttendance {
  date: string;
  serverTime: string;
  attended: boolean;
  attendance: AttendanceRecord | null;
}

export interface Employee {
  id: string;
  employeeCode: string;
  fullName: string;
  email: string;
  phone: string | null;
  department: string;
  position: string;
  /** YYYY-MM-DD */
  joinDate: string;
  isActive: boolean;
  /** null if the employee has no login account. */
  role: Role | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}
