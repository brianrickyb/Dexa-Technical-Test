import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../lib/api.ts';
import { employeeFixture } from '../../test/fixtures.ts';
import { apiError, renderRoutes, signInAs } from '../../test/render.tsx';
import { EmployeeFormPage } from './EmployeeFormPage.tsx';

vi.mock('../../lib/api.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/api.ts')>();
  return { ...actual, api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } };
});

const get = vi.mocked(api.get);
const post = vi.mocked(api.post);
const patch = vi.mocked(api.patch);

const routes = [
  { path: '/hr/employees', element: <p>employee list</p> },
  { path: '/hr/employees/new', element: <EmployeeFormPage /> },
  { path: '/hr/employees/:id/edit', element: <EmployeeFormPage /> },
];

beforeEach(() => {
  localStorage.clear();
  signInAs('HR_ADMIN', 'admin-id');
  get.mockImplementation(async (url: string) => {
    if (url === '/employees/departments') return { data: ['Engineering', 'Finance'] };
    if (url === '/employees/emp-budi') return { data: employeeFixture() };
    if (url === '/employees/admin-id')
      return {
        data: employeeFixture({ id: 'admin-id', fullName: 'Siti Rahmawati', role: 'HR_ADMIN' }),
      };
    throw new Error(`unexpected GET ${url}`);
  });
});

describe('add employee', () => {
  async function fillRequired(user: ReturnType<typeof userEvent.setup>) {
    await user.type(await screen.findByLabelText(/Full name/), 'Rina Wijaya');
    await user.type(screen.getByLabelText(/Work email/), 'Rina@Example.com');
    await user.type(screen.getByLabelText(/Department/), 'Finance');
    await user.type(screen.getByLabelText(/Position/), 'Accountant');
    await user.type(screen.getByLabelText(/Join date/), '2026-01-05');
    await user.type(screen.getByLabelText(/^Password/), 'Secret123');
  }

  it('sends a clean payload and returns to the list', async () => {
    post.mockResolvedValue({
      data: employeeFixture({ fullName: 'Rina Wijaya', employeeCode: 'EMP-0007' }),
    });
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, '/hr/employees/new', { withAuth: true });

    await fillRequired(user);
    await user.click(screen.getByRole('button', { name: 'Add employee' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/hr/employees'));
    expect(post).toHaveBeenCalledWith('/employees', {
      fullName: 'Rina Wijaya',
      email: 'rina@example.com',
      phone: null,
      department: 'Finance',
      position: 'Accountant',
      joinDate: '2026-01-05',
      role: 'EMPLOYEE',
      employeeCode: undefined,
      password: 'Secret123',
    });
    expect(await screen.findByText('Added Rina Wijaya as EMP-0007.')).toBeTruthy();
  });

  it('puts a duplicate email error on the email field', async () => {
    post.mockRejectedValue(await apiError(409, 'This email is already used by another employee'));
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, '/hr/employees/new', { withAuth: true });

    await fillRequired(user);
    await user.click(screen.getByRole('button', { name: 'Add employee' }));

    const email = screen.getByLabelText(/Work email/);
    await waitFor(() => expect(email.getAttribute('aria-invalid')).toBe('true'));
    expect(screen.getByText('This email is already used by another employee')).toBeTruthy();
    expect(router.state.location.pathname).toBe('/hr/employees/new');
  });

  it('blocks submission until required fields are valid', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, '/hr/employees/new', { withAuth: true });
    await user.click(await screen.findByRole('button', { name: 'Add employee' }));
    expect(await screen.findByText('Enter the full name.')).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });
});

describe('edit employee', () => {
  it('sends only the fields that changed', async () => {
    patch.mockResolvedValue({ data: employeeFixture({ position: 'Senior Engineer' }) });
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, '/hr/employees/emp-budi/edit', { withAuth: true });

    const position = await screen.findByLabelText(/Position/);
    await user.clear(position);
    await user.type(position, 'Senior Engineer');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/hr/employees'));
    expect(patch).toHaveBeenCalledWith('/employees/emp-budi', { position: 'Senior Engineer' });
  });

  it('keeps the save button off until something changes', async () => {
    renderRoutes(routes, '/hr/employees/emp-budi/edit', { withAuth: true });
    const save = await screen.findByRole('button', { name: 'Save changes' });
    expect((save as HTMLButtonElement).disabled).toBe(true);
  });

  it("doesn't let admins change their own role", async () => {
    patch.mockResolvedValue({ data: employeeFixture({ id: 'admin-id' }) });
    const user = userEvent.setup();
    renderRoutes(routes, '/hr/employees/admin-id/edit', { withAuth: true });

    expect(await screen.findByText("You can't change your own role.")).toBeTruthy();
    expect(screen.queryByRole('combobox', { name: /Role/ })).toBeNull();

    await user.type(screen.getByLabelText(/Phone/), '9');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(patch).toHaveBeenCalled());
    expect(patch.mock.calls[0][1]).not.toHaveProperty('role');
  });
});
