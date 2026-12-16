import { z } from 'zod';

/** Mirrors the gateway's CreateEmployeeRequestDto / UpdateEmployeeRequestDto rules. */
const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;
const PASSWORD_MESSAGE = 'Use 8–72 characters with at least one letter and one number.';

const required = (label: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `Enter the ${label}.`)
    .max(max, `Keep the ${label} under ${max} characters.`);

const baseFields = {
  fullName: required('full name', 150),
  email: z
    .string()
    .trim()
    .min(1, 'Enter the work email.')
    .max(191, 'Keep the email under 191 characters.')
    .pipe(z.email('Enter a valid email address, like name@company.com.')),
  phone: z
    .string()
    .trim()
    .refine((value) => value === '' || /^\+?[0-9][0-9\s-]{5,28}$/.test(value), {
      message: 'Enter a phone number like +62 812 3456 7890.',
    }),
  department: required('department', 100),
  position: required('position', 100),
  joinDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick the join date.'),
  role: z.enum(['EMPLOYEE', 'HR_ADMIN']),
};

export const createEmployeeSchema = z.object({
  ...baseFields,
  employeeCode: z
    .string()
    .trim()
    .refine((value) => value === '' || /^[A-Za-z0-9-]{3,20}$/.test(value), {
      message: 'Use 3–20 letters, digits or "-", or leave it blank to generate one.',
    }),
  password: z.string().regex(PASSWORD_RULE, PASSWORD_MESSAGE),
});

export const updateEmployeeSchema = z.object({
  ...baseFields,
  employeeCode: z.string(),
  password: z
    .string()
    .refine((value) => value === '' || PASSWORD_RULE.test(value), { message: PASSWORD_MESSAGE }),
});

export type EmployeeFormValues = z.infer<typeof createEmployeeSchema>;

export const emptyEmployeeForm: EmployeeFormValues = {
  employeeCode: '',
  fullName: '',
  email: '',
  phone: '',
  department: '',
  position: '',
  joinDate: '',
  role: 'EMPLOYEE',
  password: '',
};

/** Which field a 409 from the API belongs to, from its message. */
export function conflictField(message: string): 'email' | 'employeeCode' | null {
  const lower = message.toLowerCase();
  if (lower.includes('email')) return 'email';
  if (lower.includes('code')) return 'employeeCode';
  return null;
}
