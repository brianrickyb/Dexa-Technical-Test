import { Role } from '@dexa/shared';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import type { Repository } from 'typeorm';
import type { User } from '../users/user.entity.js';
import {
  ACCOUNT_DEACTIVATED,
  AuthService,
  INVALID_CREDENTIALS,
  INVALID_SESSION,
} from './auth.service.js';
import type { JwtPayload } from './jwt-payload.js';

const PASSWORD = 'Employee@123';

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: '9f0c1a52-1111-4d8a-9f10-6a1d2c3b4e01',
    employeeId: '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e02',
    email: 'budi.santoso@example.com',
    passwordHash: bcrypt.hashSync(PASSWORD, 4),
    role: Role.EMPLOYEE,
    isActive: true,
    lastLoginAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    ...overrides,
  };
}

describe('AuthService', () => {
  const jwt = new JwtService({ secret: 'test-secret', signOptions: { expiresIn: 3600 } });
  const config = { get: (_key: string, fallback: unknown) => fallback } as unknown as ConfigService;

  let storedUser: User | null;
  let queryEmail: string | undefined;
  let repo: {
    createQueryBuilder: ReturnType<typeof vi.fn>;
    findOneBy: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
  let service: AuthService;

  beforeEach(() => {
    storedUser = makeUser();
    queryEmail = undefined;
    const queryBuilder = {
      addSelect: vi.fn().mockReturnThis(),
      where: vi.fn((_sql: string, params: { email: string }) => {
        queryEmail = params.email;
        return queryBuilder;
      }),
      getOne: vi.fn(async () =>
        storedUser && storedUser.email === queryEmail ? storedUser : null,
      ),
    };
    repo = {
      createQueryBuilder: vi.fn(() => queryBuilder),
      findOneBy: vi.fn(async ({ id }: { id: string }) =>
        storedUser?.id === id ? storedUser : null,
      ),
      update: vi.fn(async () => ({ affected: 1 })),
    };
    service = new AuthService(repo as unknown as Repository<User>, jwt, config);
  });

  describe('login', () => {
    it('returns a signed JWT and the user for valid credentials', async () => {
      const result = await service.login({ email: 'budi.santoso@example.com', password: PASSWORD });

      expect(result.tokenType).toBe('Bearer');
      expect(result.expiresIn).toBe(28800);
      expect(result.user).toEqual({
        id: storedUser!.id,
        employeeId: storedUser!.employeeId,
        email: 'budi.santoso@example.com',
        role: Role.EMPLOYEE,
      });
      const payload = await jwt.verifyAsync<JwtPayload>(result.accessToken);
      expect(payload).toMatchObject({ sub: storedUser!.id, role: Role.EMPLOYEE });
    });

    it('never puts the password hash in the token or the response', async () => {
      const result = await service.login({ email: 'budi.santoso@example.com', password: PASSWORD });
      expect(JSON.stringify(result)).not.toContain(storedUser!.passwordHash);
      expect(JSON.stringify(jwt.decode(result.accessToken))).not.toContain('password');
    });

    it('matches the email case-insensitively and ignores surrounding spaces', async () => {
      await expect(
        service.login({ email: '  Budi.Santoso@Example.com ', password: PASSWORD }),
      ).resolves.toBeDefined();
    });

    it('records the login time', async () => {
      await service.login({ email: 'budi.santoso@example.com', password: PASSWORD });
      expect(repo.update).toHaveBeenCalledWith(storedUser!.id, { lastLoginAt: expect.any(Date) });
    });

    it('rejects a wrong password with 401', async () => {
      const attempt = service.login({ email: 'budi.santoso@example.com', password: 'wrong' });
      await expect(attempt).rejects.toThrow(UnauthorizedException);
      await expect(attempt).rejects.toThrow(INVALID_CREDENTIALS);
      expect(repo.update).not.toHaveBeenCalled();
    });

    it('rejects an unknown email with the same 401 message (no account enumeration)', async () => {
      const attempt = service.login({ email: 'nobody@example.com', password: PASSWORD });
      await expect(attempt).rejects.toThrow(UnauthorizedException);
      await expect(attempt).rejects.toThrow(INVALID_CREDENTIALS);
    });

    it('rejects a deactivated account with 403 even when the password is right', async () => {
      storedUser = makeUser({ isActive: false });
      const attempt = service.login({ email: 'budi.santoso@example.com', password: PASSWORD });
      await expect(attempt).rejects.toThrow(ForbiddenException);
      await expect(attempt).rejects.toThrow(ACCOUNT_DEACTIVATED);
      expect(repo.update).not.toHaveBeenCalled();
    });

    it('does not reveal a deactivated account to someone with the wrong password', async () => {
      storedUser = makeUser({ isActive: false });
      await expect(
        service.login({ email: 'budi.santoso@example.com', password: 'wrong' }),
      ).rejects.toThrow(INVALID_CREDENTIALS);
    });
  });

  describe('verifyToken', () => {
    it('returns the user for a valid token', async () => {
      const { accessToken } = await service.login({
        email: 'budi.santoso@example.com',
        password: PASSWORD,
      });
      await expect(service.verifyToken(accessToken)).resolves.toMatchObject({
        id: storedUser!.id,
        role: Role.EMPLOYEE,
      });
    });

    it('rejects a token signed with another secret', async () => {
      const forged = await new JwtService({ secret: 'other' }).signAsync({ sub: storedUser!.id });
      await expect(service.verifyToken(forged)).rejects.toThrow(INVALID_SESSION);
    });

    it('rejects an expired token', async () => {
      const expired = await jwt.signAsync({ sub: storedUser!.id }, { expiresIn: -10 });
      await expect(service.verifyToken(expired)).rejects.toThrow(UnauthorizedException);
    });

    it('cuts off a user deactivated after logging in', async () => {
      const { accessToken } = await service.login({
        email: 'budi.santoso@example.com',
        password: PASSWORD,
      });
      storedUser = makeUser({ isActive: false });
      await expect(service.verifyToken(accessToken)).rejects.toThrow(INVALID_SESSION);
    });

    it('cuts off a user that no longer exists (deleted)', async () => {
      const { accessToken } = await service.login({
        email: 'budi.santoso@example.com',
        password: PASSWORD,
      });
      storedUser = null;
      await expect(service.verifyToken(accessToken)).rejects.toThrow(INVALID_SESSION);
    });
  });
});
