import { AUTH_PATTERNS, AUTH_SERVICE, type AuthUser, isRpcErrorPayload } from '@dexa/shared';
import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ClientProxy } from '@nestjs/microservices';
import { RpcClient } from '../../common/rpc/rpc-client.service.js';
import type { AuthenticatedRequest } from '../authenticated-request.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';

export function extractBearerToken(header: string | undefined): string | null {
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  return scheme?.toLowerCase() === 'bearer' && token ? token : null;
}

/**
 * Global guard: every route needs a valid bearer token unless marked @Public().
 *
 * The gateway does not hold the JWT secret. It asks auth-service to verify the
 * token, which also confirms the account is still active, so deactivating an
 * employee cuts off their access on the next request.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly rpc: RpcClient,
    @Inject(AUTH_SERVICE) private readonly authClient: ClientProxy,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractBearerToken(request.headers.authorization);
    if (!token) throw new UnauthorizedException('Missing bearer token');

    try {
      request.user = await this.rpc.send<AuthUser>(this.authClient, AUTH_PATTERNS.VERIFY_TOKEN, {
        token,
      });
    } catch (error) {
      // A malformed token fails auth-service's payload validation (400): still a 401 to the client.
      if (isRpcErrorPayload(error) && error.statusCode < 500) {
        throw new UnauthorizedException(
          error.statusCode === 401 ? error.message : 'Invalid bearer token',
        );
      }
      throw error;
    }
    return true;
  }
}
