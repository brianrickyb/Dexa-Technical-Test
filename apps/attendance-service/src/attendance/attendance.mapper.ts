import type { AttendanceRecord } from '@dexa/shared';
import type { Attendance } from './attendance.entity.js';

export function toAttendanceRecord(attendance: Attendance): AttendanceRecord {
  return {
    id: attendance.id,
    employeeId: attendance.employeeId,
    attendanceDate: attendance.attendanceDate,
    clockInAt: attendance.clockInAt.toISOString(),
    photoPath: attendance.photoPath,
    notes: attendance.notes,
    createdAt: attendance.createdAt.toISOString(),
  };
}
