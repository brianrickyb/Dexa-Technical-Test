import { ConflictException, ValidationPipe } from '@nestjs/common';
import type { Repository } from 'typeorm';
import type { Attendance } from './attendance.entity.js';
import { AttendanceService } from './attendance.service.js';
import type { Clock } from './clock.js';
import { ClockInDto } from './dto/attendance-requests.dto.js';

const EMPLOYEE_ID = '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e02';

/** In-memory stand-in for the attendances table, including its unique (employee, date) index. */
function createRepository() {
  const rows: Attendance[] = [];
  const repo = {
    rows,
    findOneBy: vi.fn(
      async ({ employeeId, attendanceDate }: Partial<Attendance>) =>
        rows.find((r) => r.employeeId === employeeId && r.attendanceDate === attendanceDate) ??
        null,
    ),
    create: vi.fn((data: Partial<Attendance>) => ({ ...data }) as Attendance),
    save: vi.fn(async (row: Attendance) => {
      if (
        rows.some((r) => r.employeeId === row.employeeId && r.attendanceDate === row.attendanceDate)
      ) {
        throw Object.assign(new Error('Duplicate entry'), { code: 'ER_DUP_ENTRY' });
      }
      const saved = { ...row, id: `att-${rows.length + 1}`, createdAt: new Date() } as Attendance;
      rows.push(saved);
      return saved;
    }),
  };
  return repo;
}

/** A clock the test can move. */
class FakeClock implements Clock {
  private current: Date;

  constructor(iso: string) {
    this.current = new Date(iso);
  }

  now(): Date {
    return new Date(this.current.getTime());
  }

  set(iso: string): void {
    this.current = new Date(iso);
  }
}

function setup(nowIso: string) {
  const clock = new FakeClock(nowIso);
  const repo = createRepository();
  const service = new AttendanceService(repo as unknown as Repository<Attendance>, clock);
  return { service, repo, clock };
}

const clockIn = (photoPath = '2026/12/photo.jpg', notes?: string) => ({
  employeeId: EMPLOYEE_ID,
  photoPath,
  notes,
});

describe('AttendanceService clock-in rules', () => {
  it('stamps the clock-in with the server clock and derives the Jakarta date', async () => {
    const { service } = setup('2026-12-16T01:15:42.789Z'); // 08:15 WIB

    const record = await service.clockIn(clockIn());

    expect(record.clockInAt).toBe('2026-12-16T01:15:42.000Z');
    expect(record.attendanceDate).toBe('2026-12-16');
    expect(record.photoPath).toBe('2026/12/photo.jpg');
  });

  it('uses the Jakarta calendar day, not UTC, around midnight', async () => {
    // 23:30 UTC on the 15th is 06:30 WIB on the 16th.
    const { service } = setup('2026-12-15T23:30:00Z');
    expect((await service.clockIn(clockIn())).attendanceDate).toBe('2026-12-16');
  });

  it('ignores any time the caller tries to send', async () => {
    const pipe = new ValidationPipe({ whitelist: true, transform: true });
    const dto = (await pipe.transform(
      {
        ...clockIn(),
        clockInAt: '2020-01-01T00:00:00Z',
        attendanceDate: '2020-01-01',
      },
      { type: 'body', metatype: ClockInDto },
    )) as ClockInDto;
    expect(dto).not.toHaveProperty('clockInAt');
    expect(dto).not.toHaveProperty('attendanceDate');

    const { service } = setup('2026-12-16T02:00:00Z');
    const record = await service.clockIn(dto);
    expect(record.attendanceDate).toBe('2026-12-16');
    expect(record.clockInAt).toBe('2026-12-16T02:00:00.000Z');
  });

  it('rejects a second clock-in on the same Jakarta day with 409 and the first time', async () => {
    const { service, clock, repo } = setup('2026-12-16T01:05:00Z'); // 08:05 WIB
    await service.clockIn(clockIn());

    clock.set('2026-12-16T09:00:00Z'); // 16:00 WIB, same day
    const second = service.clockIn(clockIn('2026/12/other.jpg'));

    await expect(second).rejects.toThrow(ConflictException);
    await expect(second).rejects.toThrow('You have already clocked in today at 08:05 WIB.');
    expect(repo.rows).toHaveLength(1);
  });

  it('allows the next clock-in once the Jakarta day has changed', async () => {
    const { service, clock, repo } = setup('2026-12-16T10:00:00Z'); // 17:00 WIB on the 16th
    await service.clockIn(clockIn());

    clock.set('2026-12-16T17:00:00Z'); // 00:00 WIB on the 17th
    const next = await service.clockIn(clockIn());

    expect(next.attendanceDate).toBe('2026-12-17');
    expect(repo.rows).toHaveLength(2);
  });

  it('turns a lost race at the unique index into the same 409', async () => {
    const { service, repo } = setup('2026-12-16T01:00:00Z');
    // Simulate the other request inserting between our check and our insert.
    repo.findOneBy.mockResolvedValueOnce(null);
    repo.rows.push({
      id: 'other',
      employeeId: EMPLOYEE_ID,
      attendanceDate: '2026-12-16',
    } as Attendance);

    await expect(service.clockIn(clockIn())).rejects.toThrow(ConflictException);
  });

  it('keeps one attendance per employee, not per company', async () => {
    const { service } = setup('2026-12-16T01:00:00Z');
    await service.clockIn(clockIn());
    await expect(
      service.clockIn({ ...clockIn(), employeeId: '2d3e4f5a-6b7c-4d8e-9f0a-1b2c3d4e5f03' }),
    ).resolves.toMatchObject({ attendanceDate: '2026-12-16' });
  });

  it('stores an optional note, and null when absent', async () => {
    const { service, clock } = setup('2026-12-16T01:00:00Z');
    expect((await service.clockIn(clockIn('a.jpg', 'Focus day'))).notes).toBe('Focus day');
    clock.set('2026-12-17T01:00:00Z');
    expect((await service.clockIn(clockIn('b.jpg'))).notes).toBeNull();
  });
});

describe('AttendanceService today', () => {
  it('reports today in Jakarta with the server time and no record yet', async () => {
    const { service } = setup('2026-12-16T18:00:00Z'); // 01:00 WIB on the 17th
    await expect(service.findToday(EMPLOYEE_ID)).resolves.toEqual({
      date: '2026-12-17',
      serverTime: '2026-12-16T18:00:00.000Z',
      attendance: null,
    });
  });

  it("returns today's record after clocking in", async () => {
    const { service } = setup('2026-12-16T01:00:00Z');
    const record = await service.clockIn(clockIn());
    expect((await service.findToday(EMPLOYEE_ID)).attendance).toEqual(record);
  });
});

describe('ClockInDto', () => {
  const pipe = new ValidationPipe({ whitelist: true, transform: true });
  const validate = (body: object) => pipe.transform(body, { type: 'body', metatype: ClockInDto });

  it('rejects path traversal in photoPath', async () => {
    await expect(validate(clockIn('../../etc/passwd'))).rejects.toThrow();
    await expect(validate(clockIn('/abs/path.jpg'))).rejects.toThrow();
  });

  it('rejects notes over 500 characters', async () => {
    await expect(validate(clockIn('a.jpg', 'x'.repeat(501)))).rejects.toThrow();
  });
});
