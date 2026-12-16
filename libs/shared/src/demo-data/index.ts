import { Role } from '../enums/role.enum.js';

/**
 * Demo data shared by the seed scripts of auth-, employee- and attendance-service.
 *
 * Each service seeds only its own schema, so the IDs are fixed here: that is how a
 * login in auth_db, an employee in employee_db and attendance rows in attendance_db
 * end up pointing at the same person without any cross-database query.
 *
 * Exposed on a separate entry point (`@dexa/shared/demo-data`) so that only seed
 * code imports it. These credentials are for local demos only.
 */
export interface DemoEmployee {
  id: string;
  employeeCode: string;
  fullName: string;
  email: string;
  phone: string;
  department: string;
  position: string;
  joinDate: string;
  role: Role;
  password: string;
}

export const DEMO_ADMIN_PASSWORD = 'Admin@123';
export const DEMO_EMPLOYEE_PASSWORD = 'Employee@123';

export const DEMO_EMPLOYEES: readonly DemoEmployee[] = [
  {
    id: '0b7f6a52-3c1e-4d8a-9f10-6a1d2c3b4e01',
    employeeCode: 'EMP-0001',
    fullName: 'Siti Rahmawati',
    email: 'hr.admin@example.com',
    phone: '+62 812-1000-0001',
    department: 'Human Resources',
    position: 'HR Manager',
    joinDate: '2019-03-01',
    role: Role.HR_ADMIN,
    password: DEMO_ADMIN_PASSWORD,
  },
  {
    id: '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e02',
    employeeCode: 'EMP-0002',
    fullName: 'Budi Santoso',
    email: 'budi.santoso@example.com',
    phone: '+62 812-1000-0002',
    department: 'Engineering',
    position: 'Software Engineer',
    joinDate: '2021-07-12',
    role: Role.EMPLOYEE,
    password: DEMO_EMPLOYEE_PASSWORD,
  },
  {
    id: '2d3e4f5a-6b7c-4d8e-9f0a-1b2c3d4e5f03',
    employeeCode: 'EMP-0003',
    fullName: 'Dewi Lestari',
    email: 'dewi.lestari@example.com',
    phone: '+62 812-1000-0003',
    department: 'Finance',
    position: 'Accountant',
    joinDate: '2020-01-06',
    role: Role.EMPLOYEE,
    password: DEMO_EMPLOYEE_PASSWORD,
  },
  {
    id: '3e4f5a6b-7c8d-4e9f-8a1b-2c3d4e5f6a04',
    employeeCode: 'EMP-0004',
    fullName: 'Andi Pratama',
    email: 'andi.pratama@example.com',
    phone: '+62 812-1000-0004',
    department: 'Marketing',
    position: 'Digital Marketing Specialist',
    joinDate: '2022-02-14',
    role: Role.EMPLOYEE,
    password: DEMO_EMPLOYEE_PASSWORD,
  },
  {
    id: '4f5a6b7c-8d9e-4f0a-9b2c-3d4e5f6a7b05',
    employeeCode: 'EMP-0005',
    fullName: 'Rina Wijaya',
    email: 'rina.wijaya@example.com',
    phone: '+62 812-1000-0005',
    department: 'Engineering',
    position: 'QA Engineer',
    joinDate: '2023-05-02',
    role: Role.EMPLOYEE,
    password: DEMO_EMPLOYEE_PASSWORD,
  },
  {
    id: '5a6b7c8d-9e0f-4a1b-8c3d-4e5f6a7b8c06',
    employeeCode: 'EMP-0006',
    fullName: 'Fajar Nugroho',
    email: 'fajar.nugroho@example.com',
    phone: '+62 812-1000-0006',
    department: 'Operations',
    position: 'Operations Analyst',
    joinDate: '2024-09-16',
    role: Role.EMPLOYEE,
    password: DEMO_EMPLOYEE_PASSWORD,
  },
];
