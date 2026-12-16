import type { EmployeeRecord } from '@dexa/shared';
import type { Employee } from './employee.entity.js';

export function toEmployeeRecord(employee: Employee): EmployeeRecord {
  return {
    id: employee.id,
    employeeCode: employee.employeeCode,
    fullName: employee.fullName,
    email: employee.email,
    phone: employee.phone,
    department: employee.department,
    position: employee.position,
    joinDate: employee.joinDate,
    isActive: employee.isActive,
    createdAt: employee.createdAt.toISOString(),
    updatedAt: employee.updatedAt.toISOString(),
    deletedAt: employee.deletedAt ? employee.deletedAt.toISOString() : null,
  };
}
