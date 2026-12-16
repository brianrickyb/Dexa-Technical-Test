import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../lib/api.ts';
import { addDaysIso, toJakartaIsoDate } from '../../lib/time.ts';
import type { AttendanceRecord } from '../../lib/types.ts';
import { employeeFixture } from '../../test/fixtures.ts';
import { renderRoutes } from '../../test/render.tsx';
import { AttendancePage } from './AttendancePage.tsx';

vi.mock('../../lib/api.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/api.ts')>();
  return { ...actual, api: { get: vi.fn() } };
});

const get = vi.mocked(api.get);

const records: AttendanceRecord[] = [
  {
    id: 'a1',
    employeeId: 'emp-budi',
    attendanceDate: '2026-12-15',
    clockInAt: '2026-12-15T00:53:00.000Z',
    notes: 'Stand-up then sprint work',
    photoUrl: '/api/attendance/a1/photo',
    employee: {
      id: 'emp-budi',
      employeeCode: 'EMP-0002',
      fullName: 'Budi Santoso',
      department: 'Engineering',
      deleted: false,
    },
  },
  {
    id: 'a2',
    employeeId: 'emp-gone',
    attendanceDate: '2026-12-14',
    clockInAt: '2026-12-14T01:10:00.000Z',
    notes: null,
    photoUrl: '/api/attendance/a2/photo',
    employee: {
      id: 'emp-gone',
      employeeCode: 'EMP-0009',
      fullName: 'Former Person',
      department: 'Ops',
      deleted: true,
    },
  },
];

const attendanceCalls = () => get.mock.calls.filter(([url]) => url === '/attendance');

beforeEach(() => {
  get.mockImplementation(async (url: string) => {
    if (url === '/employees')
      return {
        data: {
          items: [employeeFixture()],
          meta: { page: 1, limit: 100, totalItems: 1, totalPages: 1 },
        },
      };
    if (url === '/attendance')
      return {
        data: { items: records, meta: { page: 1, limit: 15, totalItems: 2, totalPages: 1 } },
      };
    return { data: new Blob() };
  });
});

describe('HR AttendancePage', () => {
  it('shows the last 7 days for everyone, marking deleted employees', async () => {
    renderRoutes([{ path: '/hr/attendance', element: <AttendancePage /> }], '/hr/attendance');
    expect(await screen.findByText('Former Person')).toBeTruthy();
    expect(screen.getByText('Deleted')).toBeTruthy();
    // Once in the desktop Clock-in column, once stacked under the date for small screens.
    expect(screen.getAllByText('07:53 WIB')).toHaveLength(2);
    expect(screen.getByText('2 clock-ins in this view. View only.')).toBeTruthy();
    const today = toJakartaIsoDate();
    expect(attendanceCalls()[0][1]).toEqual({
      params: { from: addDaysIso(today, -6), to: today, page: 1, limit: 15 },
    });
  });

  it('filters by employee through the URL', async () => {
    const user = userEvent.setup();
    const { router } = renderRoutes(
      [{ path: '/hr/attendance', element: <AttendancePage /> }],
      '/hr/attendance',
    );
    await screen.findByText('Former Person');
    await screen.findByRole('option', { name: /Budi Santoso · EMP-0002/ });

    await user.selectOptions(screen.getByLabelText('Employee'), 'emp-budi');
    await waitFor(() => expect(router.state.location.search).toContain('employeeId=emp-budi'));
    await waitFor(() =>
      expect(attendanceCalls().at(-1)?.[1]).toMatchObject({
        params: { employeeId: 'emp-budi', page: 1 },
      }),
    );
  });

  it('opens a photo preview with who and when', async () => {
    const user = userEvent.setup();
    renderRoutes([{ path: '/hr/attendance', element: <AttendancePage /> }], '/hr/attendance');
    await user.click(await screen.findByRole('button', { name: /View photo from Budi Santoso/ }));
    expect(await screen.findByRole('dialog', { name: 'Budi Santoso · proof photo' })).toBeTruthy();
  });
});
