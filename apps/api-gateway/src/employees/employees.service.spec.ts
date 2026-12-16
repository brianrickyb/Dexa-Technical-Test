import {
  AUTH_PATTERNS,
  type AuthUser,
  EMPLOYEE_PATTERNS,
  type EmployeeRecord,
  Role,
  type UserAccount,
} from '@dexa/shared';
import { BadRequestException, Logger } from '@nestjs/common';
import type { ClientProxy } from '@nestjs/microservices';
import type { RpcClient } from '../common/rpc/rpc-client.service.js';
import {
  CANNOT_CHANGE_OWN_ROLE,
  CANNOT_DEACTIVATE_SELF,
  CANNOT_DELETE_SELF,
  EmployeesService,
} from './employees.service.js';

const EMPLOYEE_ID = '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e02';
const ADMIN: AuthUser = {
  id: 'admin-user',
  employeeId: '0b7f6a52-3c1e-4d8a-9f10-6a1d2c3b4e01',
  email: 'hr.admin@example.com',
  role: Role.HR_ADMIN,
};

const employeeRecord = (overrides: Partial<EmployeeRecord> = {}): EmployeeRecord => ({
  id: EMPLOYEE_ID,
  employeeCode: 'EMP-0002',
  fullName: 'Budi Santoso',
  email: 'budi.santoso@example.com',
  phone: null,
  department: 'Engineering',
  position: 'Software Engineer',
  joinDate: '2021-07-12',
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  deletedAt: null,
  ...overrides,
});

const account = (overrides: Partial<UserAccount> = {}): UserAccount => ({
  id: 'user-1',
  employeeId: EMPLOYEE_ID,
  email: 'budi.santoso@example.com',
  role: Role.EMPLOYEE,
  isActive: true,
  lastLoginAt: null,
  ...overrides,
});

const conflict = { statusCode: 409, error: 'Conflict', message: 'taken' };
const notFound = { statusCode: 404, error: 'Not Found', message: 'Login account not found' };

type Handler = (payload: any) => unknown; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Fake RpcClient: each message pattern answers from `handlers`; every call is recorded. */
function setup(handlers: Record<string, Handler>) {
  const calls: Array<{ pattern: string; payload: unknown }> = [];
  const rpc = {
    send: vi.fn(async (_client: ClientProxy, pattern: string, payload: unknown) => {
      calls.push({ pattern, payload });
      const handler = handlers[pattern];
      if (!handler) throw new Error(`unexpected pattern ${pattern}`);
      return handler(payload);
    }),
  } as unknown as RpcClient;
  const service = new EmployeesService(rpc, {} as ClientProxy, {} as ClientProxy);
  const patterns = () => calls.map((call) => call.pattern);
  return { service, calls, patterns };
}

const fail = (error: unknown) => () => {
  throw error;
};

const createDto = {
  fullName: 'Putri Maharani',
  email: 'putri@example.com',
  department: 'Engineering',
  position: 'Frontend Engineer',
  joinDate: '2026-12-01',
  password: 'Welcome@2026',
};

describe('EmployeesService (gateway orchestration)', () => {
  // Compensation paths log on purpose; keep the test output readable.
  beforeAll(() => Logger.overrideLogger(false));
  afterAll(() => Logger.overrideLogger(['log', 'error', 'warn', 'debug', 'verbose']));

  describe('create', () => {
    it('creates the employee, then a login account with the same email', async () => {
      const created = employeeRecord({ email: 'putri@example.com', fullName: 'Putri Maharani' });
      const { service, calls } = setup({
        [EMPLOYEE_PATTERNS.CREATE]: () => created,
        [AUTH_PATTERNS.CREATE_USER]: () => account({ email: 'putri@example.com' }),
      });

      const result = await service.create(createDto);

      expect(calls[0].payload).not.toHaveProperty('password');
      expect(calls[1]).toEqual({
        pattern: AUTH_PATTERNS.CREATE_USER,
        payload: {
          employeeId: created.id,
          email: 'putri@example.com',
          password: 'Welcome@2026',
          role: Role.EMPLOYEE,
        },
      });
      expect(result).toMatchObject({ fullName: 'Putri Maharani', role: Role.EMPLOYEE });
      expect(result).not.toHaveProperty('deletedAt');
    });

    it('removes the new employee again when the account cannot be created', async () => {
      const { service, calls, patterns } = setup({
        [EMPLOYEE_PATTERNS.CREATE]: () => employeeRecord(),
        [AUTH_PATTERNS.CREATE_USER]: fail(conflict),
        [EMPLOYEE_PATTERNS.REMOVE_PERMANENTLY]: () => ({ removed: true }),
      });

      await expect(service.create(createDto)).rejects.toBe(conflict);
      expect(patterns()).toEqual([
        EMPLOYEE_PATTERNS.CREATE,
        AUTH_PATTERNS.CREATE_USER,
        EMPLOYEE_PATTERNS.REMOVE_PERMANENTLY,
      ]);
      expect(calls[2].payload).toEqual({ id: EMPLOYEE_ID });
    });

    it('still reports the original error when the compensation fails too', async () => {
      const { service } = setup({
        [EMPLOYEE_PATTERNS.CREATE]: () => employeeRecord(),
        [AUTH_PATTERNS.CREATE_USER]: fail(conflict),
        [EMPLOYEE_PATTERNS.REMOVE_PERMANENTLY]: fail(new Error('employee-service down')),
      });
      await expect(service.create(createDto)).rejects.toBe(conflict);
    });

    it('does not touch auth-service when the employee itself is rejected', async () => {
      const { service, patterns } = setup({ [EMPLOYEE_PATTERNS.CREATE]: fail(conflict) });
      await expect(service.create(createDto)).rejects.toBe(conflict);
      expect(patterns()).toEqual([EMPLOYEE_PATTERNS.CREATE]);
    });
  });

  describe('update', () => {
    it('keeps the login email in sync when the employee email changes', async () => {
      const { service, calls } = setup({
        [EMPLOYEE_PATTERNS.FIND_ONE]: () => employeeRecord(),
        [EMPLOYEE_PATTERNS.UPDATE]: () => employeeRecord({ email: 'budi@example.com' }),
        [AUTH_PATTERNS.UPDATE_USER]: () => account({ email: 'budi@example.com' }),
      });

      await service.update(EMPLOYEE_ID, { email: 'budi@example.com' }, ADMIN);

      expect(calls.at(-1)).toEqual({
        pattern: AUTH_PATTERNS.UPDATE_USER,
        payload: {
          employeeId: EMPLOYEE_ID,
          email: 'budi@example.com',
          role: undefined,
          password: undefined,
        },
      });
    });

    it('does not call UPDATE_USER for changes that only concern employee data', async () => {
      const { service, patterns } = setup({
        [EMPLOYEE_PATTERNS.FIND_ONE]: () => employeeRecord(),
        [EMPLOYEE_PATTERNS.UPDATE]: () => employeeRecord({ position: 'Tech Lead' }),
        [AUTH_PATTERNS.FIND_USERS_BY_EMPLOYEE_IDS]: () => [account()],
      });
      const result = await service.update(EMPLOYEE_ID, { position: 'Tech Lead' }, ADMIN);
      expect(patterns()).not.toContain(AUTH_PATTERNS.UPDATE_USER);
      expect(result).toMatchObject({ position: 'Tech Lead', role: Role.EMPLOYEE });
    });

    it('reverts exactly the changed employee fields when the account update fails', async () => {
      const { service, calls } = setup({
        [EMPLOYEE_PATTERNS.FIND_ONE]: () => employeeRecord(),
        [EMPLOYEE_PATTERNS.UPDATE]: (payload) => employeeRecord(payload.changes),
        [AUTH_PATTERNS.UPDATE_USER]: fail(conflict),
      });

      await expect(
        service.update(EMPLOYEE_ID, { email: 'taken@example.com', position: 'Lead' }, ADMIN),
      ).rejects.toBe(conflict);

      expect(calls.at(-1)).toEqual({
        pattern: EMPLOYEE_PATTERNS.UPDATE,
        payload: {
          id: EMPLOYEE_ID,
          changes: { email: 'budi.santoso@example.com', position: 'Software Engineer' },
        },
      });
    });

    it('forbids an admin from changing their own role', async () => {
      const { service, patterns } = setup({});
      await expect(
        service.update(ADMIN.employeeId, { role: Role.EMPLOYEE }, ADMIN),
      ).rejects.toThrow(new BadRequestException(CANNOT_CHANGE_OWN_ROLE));
      expect(patterns()).toEqual([]);
    });
  });

  describe('setStatus', () => {
    it('deactivates the employee and their login', async () => {
      const { service, patterns } = setup({
        [EMPLOYEE_PATTERNS.FIND_ONE]: () => employeeRecord(),
        [EMPLOYEE_PATTERNS.SET_STATUS]: () => employeeRecord({ isActive: false }),
        [AUTH_PATTERNS.SET_USER_STATUS]: () => account({ isActive: false }),
      });
      const result = await service.setStatus(EMPLOYEE_ID, false, ADMIN);
      expect(result.isActive).toBe(false);
      expect(patterns()).toContain(AUTH_PATTERNS.SET_USER_STATUS);
    });

    it('restores the previous status when auth-service fails', async () => {
      const outage = Object.assign(new Error('down'), { code: 'ECONNREFUSED' });
      const { service, calls } = setup({
        [EMPLOYEE_PATTERNS.FIND_ONE]: () => employeeRecord({ isActive: true }),
        [EMPLOYEE_PATTERNS.SET_STATUS]: (payload) => employeeRecord({ isActive: payload.isActive }),
        [AUTH_PATTERNS.SET_USER_STATUS]: fail(outage),
      });
      await expect(service.setStatus(EMPLOYEE_ID, false, ADMIN)).rejects.toBe(outage);
      expect(calls.at(-1)).toEqual({
        pattern: EMPLOYEE_PATTERNS.SET_STATUS,
        payload: { id: EMPLOYEE_ID, isActive: true },
      });
    });

    it('succeeds for an employee without a login account', async () => {
      const { service } = setup({
        [EMPLOYEE_PATTERNS.FIND_ONE]: () => employeeRecord(),
        [EMPLOYEE_PATTERNS.SET_STATUS]: () => employeeRecord({ isActive: false }),
        [AUTH_PATTERNS.SET_USER_STATUS]: fail(notFound),
      });
      await expect(service.setStatus(EMPLOYEE_ID, false, ADMIN)).resolves.toMatchObject({
        isActive: false,
        role: null,
      });
    });

    it('forbids an admin from deactivating themselves', async () => {
      const { service } = setup({});
      await expect(service.setStatus(ADMIN.employeeId, false, ADMIN)).rejects.toThrow(
        CANNOT_DEACTIVATE_SELF,
      );
    });
  });

  describe('remove (soft delete)', () => {
    it('soft-deletes the employee, then their login account', async () => {
      const { service, patterns } = setup({
        [EMPLOYEE_PATTERNS.DELETE]: () => ({ deleted: true }),
        [AUTH_PATTERNS.DELETE_USER]: () => ({ deleted: true }),
      });
      await service.remove(EMPLOYEE_ID, ADMIN);
      expect(patterns()).toEqual([EMPLOYEE_PATTERNS.DELETE, AUTH_PATTERNS.DELETE_USER]);
    });

    it('restores the employee when the account cannot be deleted', async () => {
      const outage = Object.assign(new Error('down'), { code: 'ECONNREFUSED' });
      const { service, patterns } = setup({
        [EMPLOYEE_PATTERNS.DELETE]: () => ({ deleted: true }),
        [AUTH_PATTERNS.DELETE_USER]: fail(outage),
        [EMPLOYEE_PATTERNS.RESTORE]: () => employeeRecord(),
      });
      await expect(service.remove(EMPLOYEE_ID, ADMIN)).rejects.toBe(outage);
      expect(patterns().at(-1)).toBe(EMPLOYEE_PATTERNS.RESTORE);
    });

    it('forbids an admin from deleting themselves', async () => {
      const { service } = setup({});
      await expect(service.remove(ADMIN.employeeId, ADMIN)).rejects.toThrow(CANNOT_DELETE_SELF);
    });
  });

  describe('findAll', () => {
    it('joins each employee with its role from auth-service in one batch call', async () => {
      const other = employeeRecord({ id: '2d3e4f5a-6b7c-4d8e-9f0a-1b2c3d4e5f03' });
      const { service, calls } = setup({
        [EMPLOYEE_PATTERNS.FIND_ALL]: () => ({
          items: [employeeRecord(), other],
          meta: { page: 1, limit: 10, totalItems: 2, totalPages: 1 },
        }),
        [AUTH_PATTERNS.FIND_USERS_BY_EMPLOYEE_IDS]: () => [account({ role: Role.HR_ADMIN })],
      });

      const page = await service.findAll({ isActive: 'false', search: '' });

      expect(calls[0].payload).toMatchObject({ isActive: false, search: undefined });
      expect(calls[1].payload).toEqual({ employeeIds: [EMPLOYEE_ID, other.id] });
      expect(page.items.map((item) => item.role)).toEqual([Role.HR_ADMIN, null]);
    });
  });
});
