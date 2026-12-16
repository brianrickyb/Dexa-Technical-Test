import {
  ATTENDANCE_PATTERNS,
  type AttendanceRecord,
  type AuthUser,
  EMPLOYEE_PATTERNS,
  Role,
} from '@dexa/shared';
import type { ClientProxy } from '@nestjs/microservices';
import type { RpcClient } from '../common/rpc/rpc-client.service.js';
import { AttendanceService } from './attendance.service.js';
import type { PhotoStorage } from './photo-storage.service.js';
import { PHOTO_REQUIRED } from './photo-validation.js';
import { JPEG_BYTES, multerFile } from './__fixtures__/photos.js';

const BUDI: AuthUser = {
  id: 'u-budi',
  employeeId: '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e02',
  email: 'budi.santoso@example.com',
  role: Role.EMPLOYEE,
};
const DEWI: AuthUser = {
  ...BUDI,
  id: 'u-dewi',
  employeeId: '2d3e4f5a-6b7c-4d8e-9f0a-1b2c3d4e5f03',
};
const HR: AuthUser = { ...BUDI, id: 'u-hr', employeeId: 'hr', role: Role.HR_ADMIN };

const record = (overrides: Partial<AttendanceRecord> = {}): AttendanceRecord => ({
  id: 'att-1',
  employeeId: BUDI.employeeId,
  attendanceDate: '2026-12-16',
  clockInAt: '2026-12-16T01:05:00.000Z',
  photoPath: '2026/12/abc.jpg',
  notes: null,
  createdAt: '2026-12-16T01:05:00.000Z',
  ...overrides,
});

type Handler = (payload: any) => unknown; // eslint-disable-line @typescript-eslint/no-explicit-any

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
  const photos = {
    save: vi.fn(async () => '2026/12/new.jpg'),
    remove: vi.fn(async () => undefined),
    open: vi.fn(async () => ({ stream: 'stream', size: 3 })),
  };
  const service = new AttendanceService(
    rpc,
    photos as unknown as PhotoStorage,
    {} as ClientProxy,
    {} as ClientProxy,
  );
  return { service, calls, photos };
}

const notToday = () => ({ date: '2026-12-16', serverTime: 'x', attendance: null });

describe('AttendanceService (gateway)', () => {
  describe('clockIn', () => {
    it('stores the photo and sends only its path, never a time or the bytes', async () => {
      const { service, calls, photos } = setup({
        [ATTENDANCE_PATTERNS.FIND_TODAY]: notToday,
        [ATTENDANCE_PATTERNS.CLOCK_IN]: (payload) => record({ photoPath: payload.photoPath }),
      });

      const result = await service.clockIn(BUDI, multerFile(JPEG_BYTES), 'Focus day');

      expect(photos.save).toHaveBeenCalledWith(JPEG_BYTES, 'jpg');
      expect(calls[1]).toEqual({
        pattern: ATTENDANCE_PATTERNS.CLOCK_IN,
        payload: { employeeId: BUDI.employeeId, photoPath: '2026/12/new.jpg', notes: 'Focus day' },
      });
      expect(result.photoUrl).toBe('/api/attendance/att-1/photo');
      expect(result).not.toHaveProperty('photoPath');
    });

    it('rejects a missing photo before calling any service', async () => {
      const { service, calls, photos } = setup({});
      await expect(service.clockIn(BUDI, undefined)).rejects.toThrow(PHOTO_REQUIRED);
      expect(calls).toHaveLength(0);
      expect(photos.save).not.toHaveBeenCalled();
    });

    it('answers 409 without writing a file when today is already recorded', async () => {
      const { service, photos } = setup({
        [ATTENDANCE_PATTERNS.FIND_TODAY]: () => ({ ...notToday(), attendance: record() }),
      });
      await expect(service.clockIn(BUDI, multerFile(JPEG_BYTES))).rejects.toThrow(
        'You have already clocked in today at 08:05 WIB.',
      );
      expect(photos.save).not.toHaveBeenCalled();
    });

    it('deletes the stored photo when attendance-service rejects the clock-in', async () => {
      const conflict = { statusCode: 409, error: 'Conflict', message: 'race lost' };
      const { service, photos } = setup({
        [ATTENDANCE_PATTERNS.FIND_TODAY]: notToday,
        [ATTENDANCE_PATTERNS.CLOCK_IN]: () => {
          throw conflict;
        },
      });
      await expect(service.clockIn(BUDI, multerFile(JPEG_BYTES))).rejects.toBe(conflict);
      expect(photos.remove).toHaveBeenCalledWith('2026/12/new.jpg');
    });
  });

  describe('history', () => {
    it("scopes 'my history' to the caller's own employee id", async () => {
      const { service, calls } = setup({
        [ATTENDANCE_PATTERNS.FIND_ALL]: () => ({ items: [], meta: {} }),
      });
      await service.myHistory(BUDI, { from: '2026-12-01', to: '2026-12-31' });
      expect(calls[0].payload).toMatchObject({
        employeeIds: [BUDI.employeeId],
        from: '2026-12-01',
        to: '2026-12-31',
      });
    });

    it('adds employee names for HR, flagging deleted employees', async () => {
      const { service, calls } = setup({
        [ATTENDANCE_PATTERNS.FIND_ALL]: () => ({
          items: [record(), record({ id: 'att-2' }), record({ id: 'att-3', employeeId: 'gone' })],
          meta: { page: 1, limit: 10, totalItems: 3, totalPages: 1 },
        }),
        [EMPLOYEE_PATTERNS.FIND_BY_IDS]: () => [
          {
            id: BUDI.employeeId,
            employeeCode: 'EMP-0002',
            fullName: 'Budi Santoso',
            department: 'Engineering',
            deletedAt: '2026-12-20T00:00:00.000Z',
          },
        ],
      });

      const page = await service.findAll({});

      expect(calls[1].payload).toEqual({ ids: [BUDI.employeeId, 'gone'] }); // de-duplicated
      expect(page.items[0].employee).toMatchObject({ fullName: 'Budi Santoso', deleted: true });
      expect(page.items[2].employee).toBeNull();
    });
  });

  describe('photo access', () => {
    const handlers = { [ATTENDANCE_PATTERNS.FIND_ONE]: () => record() };

    it('lets the owner and HR read the photo', async () => {
      await expect(setup(handlers).service.photo(BUDI, 'att-1')).resolves.toBeDefined();
      await expect(setup(handlers).service.photo(HR, 'att-1')).resolves.toBeDefined();
    });

    it("hides another employee's photo behind a 404", async () => {
      const { service, photos } = setup(handlers);
      await expect(service.photo(DEWI, 'att-1')).rejects.toThrow('Attendance record not found');
      expect(photos.open).not.toHaveBeenCalled();
    });
  });
});
