import { describe, expect, it } from 'vitest';
import {
  conflictField,
  createEmployeeSchema,
  emptyEmployeeForm,
  updateEmployeeSchema,
} from './employee-schema.ts';

const valid = {
  ...emptyEmployeeForm,
  fullName: 'Rina Wijaya',
  email: 'rina@example.com',
  department: 'Finance',
  position: 'Accountant',
  joinDate: '2026-01-05',
  password: 'Secret123',
};

const messages = (result: {
  success: boolean;
  error?: { issues: { path: PropertyKey[]; message: string }[] };
}) => Object.fromEntries((result.error?.issues ?? []).map((i) => [String(i.path[0]), i.message]));

describe('employee form schema', () => {
  it('accepts a complete new employee with optional fields blank', () => {
    expect(createEmployeeSchema.safeParse(valid).success).toBe(true);
  });

  it('requires a strong password on create but allows blank on edit', () => {
    expect(messages(createEmployeeSchema.safeParse({ ...valid, password: '' }))).toHaveProperty(
      'password',
    );
    expect(
      messages(createEmployeeSchema.safeParse({ ...valid, password: 'lettersonly' })),
    ).toHaveProperty('password');
    expect(updateEmployeeSchema.safeParse({ ...valid, password: '' }).success).toBe(true);
    expect(
      messages(updateEmployeeSchema.safeParse({ ...valid, password: 'short1' })),
    ).toHaveProperty('password');
  });

  it('checks the email, phone and employee code formats like the API', () => {
    const result = messages(
      createEmployeeSchema.safeParse({
        ...valid,
        email: 'nope',
        phone: 'call me',
        employeeCode: 'a b',
      }),
    );
    expect(Object.keys(result).sort()).toEqual(['email', 'employeeCode', 'phone']);
    expect(
      createEmployeeSchema.safeParse({
        ...valid,
        phone: '+62 812-3456-7890',
        employeeCode: 'emp-0099',
      }).success,
    ).toBe(true);
  });

  it('maps API conflicts to the field they belong to', () => {
    expect(conflictField('This email is already used by another employee')).toBe('email');
    expect(conflictField('A login account with this email already exists')).toBe('email');
    expect(conflictField('This employee code is already in use')).toBe('employeeCode');
    expect(conflictField('Something else')).toBeNull();
  });
});
