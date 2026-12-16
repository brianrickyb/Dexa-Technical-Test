import type { Employee } from '../lib/types.ts';

export function employeeFixture(overrides: Partial<Employee> = {}): Employee {
  return {
    id: 'emp-budi',
    employeeCode: 'EMP-0002',
    fullName: 'Budi Santoso',
    email: 'budi.santoso@example.com',
    phone: '+62 812 0000 0002',
    department: 'Engineering',
    position: 'Software Engineer',
    joinDate: '2024-01-15',
    isActive: true,
    role: 'EMPLOYEE',
    lastLoginAt: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}
