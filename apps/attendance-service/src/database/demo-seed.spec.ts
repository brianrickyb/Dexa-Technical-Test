import { isoWeekday, toJakartaDate } from '@dexa/shared';
import { buildDemoAttendance } from './demo-seed.js';

describe('buildDemoAttendance', () => {
  // Thursday 17 Dec 2026, 10:00 WIB.
  const now = new Date('2026-12-17T03:00:00Z');
  const rows = buildDemoAttendance(now);

  it('covers only past weekdays of the last week, never today', () => {
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.attendanceDate! < '2026-12-17').toBe(true);
      expect(row.attendanceDate! >= '2026-12-10').toBe(true);
      expect(isoWeekday(row.attendanceDate!)).toBeLessThanOrEqual(5);
    }
  });

  it('has at most one row per employee per day', () => {
    const keys = rows.map((row) => `${row.employeeId}:${row.attendanceDate}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('clocks in between 07:30 and 09:30 WIB on the recorded date', () => {
    for (const row of rows) {
      expect(toJakartaDate(row.clockInAt!)).toBe(row.attendanceDate);
      const wib = new Date(row.clockInAt!.getTime() + 7 * 3600_000);
      const minutes = wib.getUTCHours() * 60 + wib.getUTCMinutes();
      expect(minutes).toBeGreaterThanOrEqual(7 * 60 + 30);
      expect(minutes).toBeLessThan(9 * 60 + 30);
    }
  });
});
