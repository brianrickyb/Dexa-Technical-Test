import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { ToastProvider } from '../components/ui/index.ts';
import { AuthProvider } from '../features/auth/AuthProvider.tsx';

/** Renders routes in a memory router with fresh React Query and toast providers. */
export function renderRoutes(
  routes: RouteObject[],
  initialPath: string,
  { withAuth = false }: { withAuth?: boolean } = {},
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [initialPath] });
  const wrap = (children: ReactNode) => (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>{withAuth ? <AuthProvider>{children}</AuthProvider> : children}</ToastProvider>
    </QueryClientProvider>
  );
  return { router, ...render(wrap(<RouterProvider router={router} />)) };
}

/** Builds an AxiosError-shaped rejection like the gateway's error responses. */
export async function apiError(status: number, message: string) {
  const { AxiosError } = await import('axios');
  return new AxiosError(message, String(status), undefined, undefined, {
    status,
    statusText: '',
    headers: {},
    config: { headers: {} } as never,
    data: { statusCode: status, error: '', message },
  });
}

/** Stores a signed-in session the way AuthProvider reads it on start-up. */
export function signInAs(role: 'EMPLOYEE' | 'HR_ADMIN', employeeId = 'admin-id') {
  localStorage.setItem(
    'dexa.session',
    JSON.stringify({
      accessToken: 'token',
      expiresAt: Date.now() + 3_600_000,
      user: { id: 'user-id', employeeId, email: 'hr.admin@example.com', role },
    }),
  );
}
