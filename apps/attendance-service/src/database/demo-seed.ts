import { addDays, isoWeekday, Role, toJakartaDate } from '@dexa/shared';
import { DEMO_EMPLOYEES } from '@dexa/shared/demo-data';
import type { LoggerService } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { Attendance } from '../attendance/attendance.entity.js';

const NOTES = [
  'Working on sprint tasks from home',
  'Morning stand-up, then focused work',
  null,
  'Client calls in the afternoon',
  null,
];

/**
 * Sample clock-ins for the 7 days before today (Jakarta), weekdays only, for every
 * demo employee with the EMPLOYEE role. Deterministic: a few days are skipped and
 * clock-in times vary between 07:30 and 09:29 WIB so the HR views have some texture.
 * Today is left empty so each demo employee can clock in live.
 */
export function buildDemoAttendance(now: Date): Array<Partial<Attendance>> {
  const today = toJakartaDate(now);
  const staff = DEMO_EMPLOYEES.filter((employee) => employee.role === Role.EMPLOYEE);
  const rows: Array<Partial<Attendance>> = [];

  staff.forEach((employee, employeeIndex) => {
    for (let daysAgo = 7; daysAgo >= 1; daysAgo--) {
      const date = addDays(today, -daysAgo);
      if (isoWeekday(date) > 5) continue; // weekend
      if ((employeeIndex * 3 + daysAgo) % 7 === 0) continue; // an occasional missed day

      const minutesAfter0730 = (employeeIndex * 37 + daysAgo * 23) % 120;
      const hh = String(7 + Math.floor((30 + minutesAfter0730) / 60)).padStart(2, '0');
      const mm = String((30 + minutesAfter0730) % 60).padStart(2, '0');

      rows.push({
        employeeId: employee.id,
        attendanceDate: date,
        clockInAt: new Date(`${date}T${hh}:${mm}:00+07:00`),
        photoPath: `seed/wfh-${((employeeIndex + daysAgo) % 3) + 1}.jpg`,
        notes: NOTES[(employeeIndex + daysAgo) % NOTES.length],
      });
    }
  });
  return rows;
}

/** Inserts the sample attendance. Does nothing if any attendance already exists. */
export async function seedDemoAttendance(
  dataSource: DataSource,
  logger: Pick<LoggerService, 'log'>,
): Promise<void> {
  const attendances = dataSource.getRepository(Attendance);
  if ((await attendances.count()) > 0) {
    logger.log('attendances table is not empty, skipping demo seed');
    return;
  }

  const rows = buildDemoAttendance(new Date()).map((row) => attendances.create(row));
  await attendances.save(rows);
  logger.log(`seeded ${rows.length} demo attendance records`);
}
