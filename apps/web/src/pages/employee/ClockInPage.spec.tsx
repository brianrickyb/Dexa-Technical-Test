import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../lib/api.ts';
import type { TodayAttendance } from '../../lib/types.ts';
import { apiError, renderRoutes } from '../../test/render.tsx';
import { ClockInPage } from './ClockInPage.tsx';

vi.mock('../../lib/api.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/api.ts')>();
  return { ...actual, api: { get: vi.fn(), post: vi.fn() } };
});

const get = vi.mocked(api.get);
const post = vi.mocked(api.post);

const notYet: TodayAttendance = {
  date: '2026-12-16',
  serverTime: '2026-12-16T01:00:00.000Z',
  attended: false,
  attendance: null,
};

function renderPage() {
  return renderRoutes(
    [
      { path: '/clock-in', element: <ClockInPage /> },
      { path: '/dashboard', element: <p>dashboard</p> },
    ],
    '/clock-in',
  );
}

function photo(type = 'image/jpeg', size = 2048) {
  return new File([new Uint8Array(size)], 'desk.jpg', { type });
}

describe('ClockInPage', () => {
  beforeEach(() => {
    get.mockResolvedValue({ data: notYet });
  });

  it('shows the recorded time instead of the form when already clocked in', async () => {
    get.mockResolvedValue({
      data: {
        ...notYet,
        attended: true,
        attendance: {
          id: 'a1',
          employeeId: 'e1',
          attendanceDate: '2026-12-16',
          clockInAt: '2026-12-16T01:12:00.000Z',
          notes: null,
          photoUrl: '/api/attendance/a1/photo',
        },
      },
    });
    renderPage();
    expect(await screen.findByText('You clocked in today at 08:12 WIB.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Clock in' })).toBeNull();
  });

  it('requires a photo before submitting', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Clock in' }));
    expect(
      await screen.findByText('Add a photo of your workspace before clocking in.'),
    ).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });

  it('rejects an oversized photo in the browser', async () => {
    const user = userEvent.setup({ applyAccept: false });
    const { container } = renderPage();
    await screen.findByRole('button', { name: 'Clock in' });
    await user.upload(
      container.querySelector('input[type=file]')!,
      photo('image/jpeg', 3 * 1024 * 1024),
    );
    expect(await screen.findByText(/The limit is 2 MB/)).toBeTruthy();
  });

  it('uploads the photo and notes as multipart and returns to the dashboard', async () => {
    post.mockResolvedValue({
      data: {
        id: 'a1',
        employeeId: 'e1',
        attendanceDate: '2026-12-16',
        clockInAt: '2026-12-16T01:15:00.000Z',
        notes: 'Sprint work',
        photoUrl: '/api/attendance/a1/photo',
      },
    });
    const user = userEvent.setup();
    const { container, router } = renderPage();
    await screen.findByRole('button', { name: 'Clock in' });

    await user.upload(container.querySelector('input[type=file]')!, photo());
    await user.type(screen.getByLabelText('Notes'), '  Sprint work ');
    await user.click(screen.getByRole('button', { name: 'Clock in' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard'));
    const [url, body] = post.mock.calls[0];
    expect(url).toBe('/attendance');
    const form = body as FormData;
    expect((form.get('photo') as File).name).toBe('desk.jpg');
    expect(form.get('notes')).toBe('Sprint work');
    expect(await screen.findByText('Clocked in at 08:15 WIB.')).toBeTruthy();
  });

  it('explains a duplicate clock-in from the server', async () => {
    post.mockRejectedValue(await apiError(409, 'You have already clocked in today at 07:58 WIB.'));
    const user = userEvent.setup();
    const { container } = renderPage();
    await screen.findByRole('button', { name: 'Clock in' });
    await user.upload(container.querySelector('input[type=file]')!, photo());
    await user.click(screen.getByRole('button', { name: 'Clock in' }));
    expect(await screen.findByText('You have already clocked in today at 07:58 WIB.')).toBeTruthy();
  });

  it('shows a server rejection of the photo on the photo field', async () => {
    post.mockRejectedValue(await apiError(415, 'Photo must be a JPEG, PNG or WebP image'));
    const user = userEvent.setup();
    const { container } = renderPage();
    await screen.findByRole('button', { name: 'Clock in' });
    await user.upload(container.querySelector('input[type=file]')!, photo());
    await user.click(screen.getByRole('button', { name: 'Clock in' }));
    expect(await screen.findByText('Photo must be a JPEG, PNG or WebP image')).toBeTruthy();
  });
});
