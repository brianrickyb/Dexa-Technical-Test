import type { AuthUser } from '@dexa/shared';
import type { Request } from 'express';

export interface AuthenticatedRequest extends Request {
  user: AuthUser;
}
