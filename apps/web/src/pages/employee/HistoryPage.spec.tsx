import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { api } from '../../lib/api.ts';
import { addDaysIso, toJakartaIsoDate } from '../../lib/time.ts';
import type { AttendanceRecord, Paginated } from '../../lib/types.ts';
import { renderRoutes } from '../../test/render.tsx';
import { HistoryPage } from './HistoryPage.tsx';

vi.mock('../../lib/api.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/api.ts')>();
  return { ...actual, api: { get: vi.fn(), post: vi.fn() } };
});

const get = vi.mocked(api.get);

function page(items: AttendanceRecord[]): { data: Paginated<AttendanceRecord> } {
  return {
    data: { items, meta: { page: 1, limit: 10, totalItems: items.length, totalPages: 1 } },
  };
}

const record: AttendanceRecord = {
  id: 'a1',
  employeeId: 'e1',
  attendanceDate: '2026-12-15',
  clockInAt: '2026-12-15T01:30:00.000Z',
  notes: 'Reviewing pull requests',
  photoUrl: '/api/attendance/a1/photo',
};

/** Answers list requests with `list`, photo requests with an empty blob. */
function mockApi(list: { data: Paginated<AttendanceRecord> }) {
  get.mockImplementation(async (url: string) =>
    url === '/attendance/me' ? list : { data: new Blob() },
  );
}

const listCalls = () => get.mock.calls.filter(([url]) => url === '/attendance/me');

describe('HistoryPage', () => {
  it('loads the last 30 days by default and lists clock-ins', async () => {
    mockApi(page([record]));
    renderRoutes([{ path: '/history', element: <HistoryPage /> }], '/history');

    expect(await screen.findByText('Reviewing pull requests')).toBeTruthy();
    expect(screen.getByText('08:30 WIB')).toBeTruthy();
    const today = toJakartaIsoDate();
    expect(listCalls()[0][1]).toEqual({
      params: { from: addDaysIso(today, -29), to: today, page: 1, limit: 10 },
    });
  });

  it('reads the range from the URL', async () => {
    mockApi(page([record]));
    renderRoutes(
      [{ path: '/history', element: <HistoryPage /> }],
      '/history?from=2026-12-01&to=2026-12-10&page=2',
    );
    await waitFor(() => expect(listCalls().length).toBe(1));
    expect(listCalls()[0][1]).toEqual({
      params: { from: '2026-12-01', to: '2026-12-10', page: 2, limit: 10 },
    });
  });

  it('does not query while the range is reversed', async () => {
    mockApi(page([record]));
    renderRoutes(
      [{ path: '/history', element: <HistoryPage /> }],
      '/history?from=2026-12-01&to=2026-12-10',
    );
    await screen.findByText('Reviewing pull requests');

    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-12' } });
    expect(await screen.findByText('Fix the date range')).toBeTruthy();
    expect(listCalls()).toHaveLength(1);
  });

  it('offers to widen an empty filtered range', async () => {
    mockApi(page([]));
    const user = userEvent.setup();
    const { router } = renderRoutes([{ path: '/history', element: <HistoryPage /> }], '/history');
    expect(await screen.findByText('No clock-ins in this period')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Show all time' }));
    await waitFor(() => expect(router.state.location.search).toBe('?from=&to='));
    await waitFor(() =>
      expect(listCalls().at(-1)?.[1]).toEqual({ params: { page: 1, limit: 10 } }),
    );
  });
});
