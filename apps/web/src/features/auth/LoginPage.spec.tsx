import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../lib/api.ts';
import type { LoginResponse, Role } from '../../lib/types.ts';
import { apiError, renderRoutes } from '../../test/render.tsx';
import { RequireRole } from './guards.tsx';
import { LoginPage } from './LoginPage.tsx';

vi.mock('../../lib/api.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/api.ts')>();
  return { ...actual, api: { get: vi.fn(), post: vi.fn() } };
});

const post = vi.mocked(api.post);

function loginAs(role: Role): { data: LoginResponse } {
  return {
    data: {
      accessToken: 'token',
      tokenType: 'Bearer',
      expiresIn: 3600,
      user: { id: 'u1', employeeId: 'e1', email: 'budi@example.com', role },
    },
  };
}

const routes = [
  { path: '/login', element: <LoginPage /> },
  {
    path: '/history',
    element: (
      <RequireRole roles={['EMPLOYEE']}>
        <p>history page</p>
      </RequireRole>
    ),
  },
  {
    path: '/dashboard',
    element: (
      <RequireRole roles={['EMPLOYEE']}>
        <p>dashboard page</p>
      </RequireRole>
    ),
  },
  {
    path: '/hr/employees',
    element: (
      <RequireRole roles={['HR_ADMIN']}>
        <p>hr page</p>
      </RequireRole>
    ),
  },
];

async function signIn(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Work email'), 'Budi@Example.com');
  await user.type(screen.getByLabelText('Password'), 'secret');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
}

describe('sign-in flow', () => {
  beforeEach(() => localStorage.clear());

  it('returns to the page that required sign-in', async () => {
    post.mockResolvedValue(loginAs('EMPLOYEE'));
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, '/history', { withAuth: true });

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
    await signIn(user);

    expect(await screen.findByText('history page')).toBeTruthy();
    expect(router.state.location.pathname).toBe('/history');
    expect(post).toHaveBeenCalledWith('/auth/login', {
      email: 'budi@example.com',
      password: 'secret',
    });
  });

  it("sends each role to its own home when the target isn't theirs", async () => {
    post.mockResolvedValue(loginAs('HR_ADMIN'));
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, '/history', { withAuth: true });
    await screen.findByRole('heading', { name: 'Sign in' });
    await signIn(user);
    await waitFor(() => expect(router.state.location.pathname).toBe('/hr/employees'));
  });

  it('explains a wrong password without leaving the page', async () => {
    post.mockRejectedValue(await apiError(401, 'Invalid email or password'));
    const user = userEvent.setup();
    renderRoutes(routes, '/login', { withAuth: true });
    await signIn(user);
    expect(await screen.findByText(/email and password combination is not right/)).toBeTruthy();
  });

  it('validates the form before calling the API', async () => {
    const user = userEvent.setup();
    renderRoutes(routes, '/login', { withAuth: true });
    await user.click(await screen.findByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Enter your work email.')).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });
});
