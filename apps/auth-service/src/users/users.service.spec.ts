import { Role } from '@dexa/shared';
import { ConflictException, NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import bcrypt from 'bcryptjs';
import type { Repository } from 'typeorm';
import type { User } from './user.entity.js';
import { ACCOUNT_EMAIL_TAKEN, ACCOUNT_EXISTS, UsersService } from './users.service.js';

const EMPLOYEE_ID = '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e02';

function setup(existing: Partial<User> | null = null) {
  const repo = {
    exists: vi.fn(async () => false),
    create: vi.fn((data: Partial<User>) => ({ ...data }) as User),
    save: vi.fn(async (user: User) => ({ id: 'user-1', lastLoginAt: null, ...user }) as User),
    findOneBy: vi.fn(async () => (existing ? ({ ...existing } as User) : null)),
  };
  const config = { get: () => 4 } as unknown as ConfigService; // fast bcrypt for tests
  return { service: new UsersService(repo as unknown as Repository<User>, config), repo };
}

describe('UsersService', () => {
  it('stores a bcrypt hash, never the plain password, and returns no hash', async () => {
    const { service, repo } = setup();
    const account = await service.create({
      employeeId: EMPLOYEE_ID,
      email: 'putri@example.com',
      password: 'Welcome@2026',
      role: Role.EMPLOYEE,
    });

    const stored = repo.save.mock.calls[0][0] as User;
    expect(stored.passwordHash).not.toBe('Welcome@2026');
    expect(await bcrypt.compare('Welcome@2026', stored.passwordHash)).toBe(true);
    expect(account).not.toHaveProperty('passwordHash');
    expect(account).toMatchObject({ employeeId: EMPLOYEE_ID, isActive: true, role: Role.EMPLOYEE });
  });

  it('refuses a second account for the same employee', async () => {
    const { service, repo } = setup();
    repo.exists.mockResolvedValueOnce(true);
    await expect(
      service.create({
        employeeId: EMPLOYEE_ID,
        email: 'x@example.com',
        password: 'Welcome@2026',
        role: Role.EMPLOYEE,
      }),
    ).rejects.toThrow(new ConflictException(ACCOUNT_EXISTS));
  });

  it('refuses an email used by another account', async () => {
    const { service, repo } = setup();
    repo.exists.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    await expect(
      service.create({
        employeeId: EMPLOYEE_ID,
        email: 'x@example.com',
        password: 'Welcome@2026',
        role: Role.EMPLOYEE,
      }),
    ).rejects.toThrow(ACCOUNT_EMAIL_TAKEN);
  });

  it('updates email, role and password', async () => {
    const { service, repo } = setup({
      employeeId: EMPLOYEE_ID,
      email: 'old@example.com',
      role: Role.EMPLOYEE,
    });
    const account = await service.update({
      employeeId: EMPLOYEE_ID,
      email: 'new@example.com',
      role: Role.HR_ADMIN,
      password: 'NewPass123',
    });
    expect(account).toMatchObject({ email: 'new@example.com', role: Role.HR_ADMIN });
    const stored = repo.save.mock.calls[0][0] as User;
    expect(await bcrypt.compare('NewPass123', stored.passwordHash)).toBe(true);
  });

  it('404s when the employee has no account', async () => {
    const { service } = setup(null);
    await expect(service.setStatus(EMPLOYEE_ID, false)).rejects.toThrow(NotFoundException);
  });
});
