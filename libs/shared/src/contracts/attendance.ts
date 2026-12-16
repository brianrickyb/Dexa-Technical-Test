import { formatJakartaTime } from '../time/jakarta.js';
import type { PageQuery } from './common.js';

/** Max length of the optional note an employee can add when clocking in. */
export const ATTENDANCE_NOTES_MAX_LENGTH = 500;

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  /** Working day in Asia/Jakarta, YYYY-MM-DD. */
  attendanceDate: string;
  /** Server time of the clock-in, ISO 8601 (UTC). */
  clockInAt: string;
  /** Photo location relative to the gateway's upload directory. */
  photoPath: string;
  notes: string | null;
  createdAt: string;
}

/**
 * Deliberately has no date or time: attendance-service stamps the clock-in with its
 * own clock, so neither the browser nor the gateway can choose when it happened.
 */
export interface ClockInPayload {
  employeeId: string;
  photoPath: string;
  notes?: string | null;
}

export interface TodayAttendance {
  /** Today's date in Asia/Jakarta (YYYY-MM-DD), per the server clock. */
  date: string;
  /** Current server time, ISO 8601. */
  serverTime: string;
  attendance: AttendanceRecord | null;
}

export interface ListAttendancePayload extends PageQuery {
  /** Restrict to these employees (e.g. the caller only). Omit for everyone. */
  employeeIds?: string[];
  /** Inclusive, YYYY-MM-DD */
  from?: string;
  /** Inclusive, YYYY-MM-DD */
  to?: string;
}

/** The 409 message for a second clock-in on the same day. */
export function alreadyClockedInMessage(clockInAt: Date | string | null): string {
  return clockInAt
    ? `You have already clocked in today at ${formatJakartaTime(new Date(clockInAt))} WIB.`
    : 'You have already clocked in today.';
}
