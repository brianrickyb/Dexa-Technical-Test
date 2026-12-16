import { RequireRole } from '../../features/auth/guards.tsx';
import { AppShell, type NavItem } from './AppShell.tsx';

const EMPLOYEE_NAV: NavItem[] = [
  { to: '/dashboard', label: 'Today' },
  { to: '/clock-in', label: 'Clock in' },
  { to: '/history', label: 'History' },
];

const HR_NAV: NavItem[] = [
  { to: '/hr/employees', label: 'Employees' },
  { to: '/hr/attendance', label: 'Attendance' },
];

export function EmployeeLayout() {
  return (
    <RequireRole roles={['EMPLOYEE']}>
      <AppShell portal="Attendance" nav={EMPLOYEE_NAV} />
    </RequireRole>
  );
}

export function HrLayout() {
  return (
    <RequireRole roles={['HR_ADMIN']}>
      <AppShell portal="HR admin" nav={HR_NAV} />
    </RequireRole>
  );
}
