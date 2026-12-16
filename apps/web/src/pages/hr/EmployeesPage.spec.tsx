import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../lib/api.ts';
import { employeeFixture } from '../../test/fixtures.ts';
import { renderRoutes, signInAs } from '../../test/render.tsx';
import { EmployeesPage } from './EmployeesPage.tsx';

vi.mock('../../lib/api.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/api.ts')>();
  return { ...actual, api: { get: vi.fn(), patch: vi.fn(), delete: vi.fn() } };
});

const get = vi.mocked(api.get);
const patch = vi.mocked(api.patch);
const del = vi.mocked(api.delete);

const admin = employeeFixture({
  id: 'admin-id',
  fullName: 'Siti Rahmawati',
  role: 'HR_ADMIN',
  employeeCode: 'EMP-0001',
});
const budi = employeeFixture();
const listCalls = () => get.mock.calls.filter(([url]) => url === '/employees');

beforeEach(() => {
  localStorage.clear();
  signInAs('HR_ADMIN', 'admin-id');
  get.mockImplementation(async (url: string) => {
    if (url === '/employees/departments') return { data: ['Engineering', 'HR'] };
    return {
      data: { items: [admin, budi], meta: { page: 1, limit: 10, totalItems: 2, totalPages: 1 } },
    };
  });
});

function renderPage(path = '/hr/employees') {
  return renderRoutes([{ path: '/hr/employees', element: <EmployeesPage /> }], path, {
    withAuth: true,
  });
}

describe('EmployeesPage', () => {
  it('lists employees and protects the signed-in admin from locking themselves out', async () => {
    renderPage();
    expect(await screen.findByText('Budi Santoso')).toBeTruthy();
    expect(screen.getByText('2 employees')).toBeTruthy();
    expect(
      (screen.getByRole('button', { name: 'Deactivate Siti Rahmawati' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(
      (screen.getByRole('button', { name: 'Delete Siti Rahmawati' }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(
      (screen.getByRole('button', { name: 'Deactivate Budi Santoso' }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
  });

  it('passes filters from the URL to the API', async () => {
    renderPage('/hr/employees?search=bu&department=Engineering&status=inactive&page=2');
    await waitFor(() => expect(listCalls().length).toBeGreaterThan(0));
    expect(listCalls()[0][1]).toEqual({
      params: { page: 2, limit: 10, search: 'bu', department: 'Engineering', isActive: 'false' },
    });
  });

  it('debounces search into the URL and resets to page 1', async () => {
    const user = userEvent.setup();
    const { router } = renderPage('/hr/employees?page=3');
    await screen.findByText('Budi Santoso');
    await user.type(screen.getByLabelText('Search'), 'budi');
    await waitFor(() => expect(router.state.location.search).toBe('?search=budi'));
  });

  it('deactivates after confirmation', async () => {
    patch.mockResolvedValue({ data: { ...budi, isActive: false } });
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Deactivate Budi Santoso' }));

    const dialog = screen.getByRole('dialog', { name: 'Deactivate Budi Santoso?' });
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate' }));

    await waitFor(() =>
      expect(patch).toHaveBeenCalledWith('/employees/emp-budi/status', { isActive: false }),
    );
    expect(await screen.findByText("Budi Santoso is deactivated and can't sign in.")).toBeTruthy();
  });

  it('activates an inactive employee straight away', async () => {
    get.mockImplementation(async (url: string) =>
      url === '/employees/departments'
        ? { data: [] }
        : {
            data: {
              items: [{ ...budi, isActive: false }],
              meta: { page: 1, limit: 10, totalItems: 1, totalPages: 1 },
            },
          },
    );
    patch.mockResolvedValue({ data: budi });
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Activate Budi Santoso' }));
    await waitFor(() =>
      expect(patch).toHaveBeenCalledWith('/employees/emp-budi/status', { isActive: true }),
    );
  });

  it('deletes after confirmation', async () => {
    del.mockResolvedValue({ data: undefined });
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Delete Budi Santoso' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete Budi Santoso?' });
    await user.click(within(dialog).getByRole('button', { name: 'Delete employee' }));
    await waitFor(() => expect(del).toHaveBeenCalledWith('/employees/emp-budi'));
  });
});
