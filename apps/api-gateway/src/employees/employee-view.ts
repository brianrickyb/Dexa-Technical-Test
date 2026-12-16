import type { EmployeeRecord, UserAccount } from '@dexa/shared';
import type { EmployeeDto } from './dto/employee-response.dto.js';

export function toEmployeeDto(employee: EmployeeRecord, account?: UserAccount | null): EmployeeDto {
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
    role: account?.role ?? null,
    lastLoginAt: account?.lastLoginAt ?? null,
    createdAt: employee.createdAt,
    updatedAt: employee.updatedAt,
  };
}
