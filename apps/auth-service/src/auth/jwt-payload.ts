import type { Role } from '@dexa/shared';

export interface JwtPayload {
  /** users.id */
  sub: string;
  employeeId: string;
  email: string;
  role: Role;
}
