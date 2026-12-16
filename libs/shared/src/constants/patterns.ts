/**
 * Message patterns for the TCP transport. The gateway sends with these and the
 * services handle them with @MessagePattern, so both sides import them from here
 * and never hard-code a string.
 *
 * Naming: `<service>.<action>`. Payload -> result types are in ../contracts.
 */
export const AUTH_PATTERNS = {
  PING: 'auth.ping',
  /** LoginPayload -> LoginResult */
  LOGIN: 'auth.login',
  /** VerifyTokenPayload -> AuthUser; fails if the token is bad or the user inactive */
  VERIFY_TOKEN: 'auth.verify-token',
  /** CreateUserPayload -> UserAccount */
  CREATE_USER: 'auth.user.create',
  /** UpdateUserPayload -> UserAccount */
  UPDATE_USER: 'auth.user.update',
  /** SetUserStatusPayload -> UserAccount */
  SET_USER_STATUS: 'auth.user.set-status',
  /** EmployeeIdPayload -> void (soft delete: the account can no longer log in) */
  DELETE_USER: 'auth.user.delete',
  /** EmployeeIdPayload -> UserAccount (undo of DELETE_USER) */
  RESTORE_USER: 'auth.user.restore',
  /** EmployeeIdsPayload -> UserAccount[] */
  FIND_USERS_BY_EMPLOYEE_IDS: 'auth.user.find-by-employee-ids',
} as const;

export const EMPLOYEE_PATTERNS = {
  PING: 'employee.ping',
  /** CreateEmployeePayload -> EmployeeRecord */
  CREATE: 'employee.create',
  /** ListEmployeesPayload -> Paginated<EmployeeRecord> */
  FIND_ALL: 'employee.find-all',
  /** IdPayload -> EmployeeRecord (404 if missing or deleted) */
  FIND_ONE: 'employee.find-one',
  /** IdsPayload -> EmployeeRecord[] (deleted ones included, for history screens) */
  FIND_BY_IDS: 'employee.find-by-ids',
  /** UpdateEmployeePayload -> EmployeeRecord */
  UPDATE: 'employee.update',
  /** SetEmployeeStatusPayload -> EmployeeRecord */
  SET_STATUS: 'employee.set-status',
  /** IdPayload -> void (soft delete) */
  DELETE: 'employee.delete',
  /** IdPayload -> EmployeeRecord (undo of DELETE) */
  RESTORE: 'employee.restore',
  /** IdPayload -> void. Compensation only: undoes a CREATE whose login account failed. */
  REMOVE_PERMANENTLY: 'employee.remove-permanently',
  /** {} -> string[] */
  LIST_DEPARTMENTS: 'employee.list-departments',
} as const;

export const ATTENDANCE_PATTERNS = {
  PING: 'attendance.ping',
  /** ClockInPayload -> AttendanceRecord. The service stamps the time itself; 409 if already in today. */
  CLOCK_IN: 'attendance.clock-in',
  /** EmployeeIdPayload -> TodayAttendance */
  FIND_TODAY: 'attendance.find-today',
  /** ListAttendancePayload -> Paginated<AttendanceRecord> */
  FIND_ALL: 'attendance.find-all',
  /** IdPayload -> AttendanceRecord */
  FIND_ONE: 'attendance.find-one',
} as const;
