import type { PageQuery } from './common.js';

/** Employee master data as stored by employee-service. */
export interface EmployeeRecord {
  id: string;
  employeeCode: string;
  fullName: string;
  email: string;
  phone: string | null;
  department: string;
  position: string;
  /** YYYY-MM-DD */
  joinDate: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  /** Set when the employee was (soft) deleted. Only visible through FIND_BY_IDS. */
  deletedAt: string | null;
}

export interface EmployeeFields {
  fullName: string;
  email: string;
  phone?: string | null;
  department: string;
  position: string;
  joinDate: string;
}

export interface CreateEmployeePayload extends EmployeeFields {
  /** Optional; generated as EMP-#### when omitted. */
  employeeCode?: string;
}

export interface UpdateEmployeePayload {
  id: string;
  changes: Partial<EmployeeFields>;
}

export interface SetEmployeeStatusPayload {
  id: string;
  isActive: boolean;
}

export interface ListEmployeesPayload extends PageQuery {
  /** Matches name, email or employee code (contains, case-insensitive). */
  search?: string;
  department?: string;
  isActive?: boolean;
}
