import { AUTH_PATTERNS, type AuthUser, Role } from '@dexa/shared';
import { type ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { ClientProxy } from '@nestjs/microservices';
import type { RpcClient } from '../../common/rpc/rpc-client.service.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import { ROLES_KEY } from '../decorators/roles.decorator.js';
import { extractBearerToken, JwtAuthGuard } from './jwt-auth.guard.js';
import { RolesGuard } from './roles.guard.js';

const employee: AuthUser = {
  id: 'u1',
  employeeId: 'e1',
  email: 'budi.santoso@example.com',
  role: Role.EMPLOYEE,
};

function contextFor(request: Record<string, unknown>, metadata: Record<string, unknown> = {}) {
  const handler = () => undefined;
  for (const [key, value] of Object.entries(metadata)) Reflect.defineMetadata(key, value, handler);
  return {
    getHandler: () => handler,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('extractBearerToken', () => {
  it('reads "Bearer <token>" case-insensitively', () => {
    expect(extractBearerToken('Bearer abc.def.ghi')).toBe('abc.def.ghi');
    expect(extractBearerToken('bearer abc')).toBe('abc');
  });

  it('rejects missing or other schemes', () => {
    expect(extractBearerToken(undefined)).toBeNull();
    expect(extractBearerToken('Basic dXNlcjpwYXNz')).toBeNull();
    expect(extractBearerToken('Bearer')).toBeNull();
  });
});

describe('JwtAuthGuard', () => {
  const authClient = {} as ClientProxy;

  function guardWith(send: RpcClient['send']) {
    return new JwtAuthGuard(new Reflector(), { send } as RpcClient, authClient);
  }

  it('lets @Public() routes through without calling auth-service', async () => {
    const send = vi.fn();
    const ctx = contextFor({ headers: {} }, { [IS_PUBLIC_KEY]: true });
    await expect(guardWith(send).canActivate(ctx)).resolves.toBe(true);
    expect(send).not.toHaveBeenCalled();
  });

  it('rejects a request without a bearer token', async () => {
    const ctx = contextFor({ headers: {} });
    await expect(guardWith(vi.fn()).canActivate(ctx)).rejects.toThrow('Missing bearer token');
  });

  it('asks auth-service to verify the token and attaches the user', async () => {
    const send = vi.fn().mockResolvedValue(employee);
    const request: Record<string, unknown> = { headers: { authorization: 'Bearer a.b.c' } };

    await expect(guardWith(send).canActivate(contextFor(request))).resolves.toBe(true);

    expect(send).toHaveBeenCalledWith(authClient, AUTH_PATTERNS.VERIFY_TOKEN, { token: 'a.b.c' });
    expect(request.user).toEqual(employee);
  });

  it('turns auth-service rejections (401, or 400 for a malformed token) into 401', async () => {
    const ctx = () => contextFor({ headers: { authorization: 'Bearer junk' } });
    const reject = (statusCode: number) =>
      guardWith(vi.fn().mockRejectedValue({ statusCode, error: 'x', message: 'nope' }));

    await expect(reject(401).canActivate(ctx())).rejects.toThrow(UnauthorizedException);
    await expect(reject(400).canActivate(ctx())).rejects.toThrow('Invalid bearer token');
  });

  it('does not hide an auth-service outage as a 401', async () => {
    const outage = Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' });
    const guard = guardWith(vi.fn().mockRejectedValue(outage));
    const ctx = contextFor({ headers: { authorization: 'Bearer a.b.c' } });
    await expect(guard.canActivate(ctx)).rejects.toBe(outage);
  });
});

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());

  it('allows any authenticated user when no roles are required', () => {
    expect(guard.canActivate(contextFor({ user: employee }))).toBe(true);
  });

  it('allows a user with a required role', () => {
    const ctx = contextFor(
      { user: { ...employee, role: Role.HR_ADMIN } },
      { [ROLES_KEY]: [Role.HR_ADMIN] },
    );
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('forbids a user without the required role', () => {
    const ctx = contextFor({ user: employee }, { [ROLES_KEY]: [Role.HR_ADMIN] });
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });
});
