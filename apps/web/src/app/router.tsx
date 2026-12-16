import { lazy, Suspense } from 'react';
import { createBrowserRouter, type RouteObject } from 'react-router';
import { EmployeeLayout, HrLayout } from '../components/layout/portals.tsx';
import { LoadingState } from '../components/ui/index.ts';
import { RedirectHome } from '../features/auth/guards.tsx';
import { LoginPage } from '../features/auth/LoginPage.tsx';
import { NotFoundPage } from '../pages/NotFoundPage.tsx';
import { RouteErrorPage } from '../pages/RouteErrorPage.tsx';

// Dev-only component gallery; the condition is false in production builds,
// so Vite drops the import entirely.
const devRoutes: RouteObject[] = [];
if (import.meta.env.DEV) {
  const UiGallery = lazy(() => import('../pages/dev/UiGallery.tsx'));
  devRoutes.push({
    path: '/dev/ui',
    element: (
      <Suspense fallback={<LoadingState />}>
        <UiGallery />
      </Suspense>
    ),
  });
}

export const router = createBrowserRouter([
  {
    errorElement: <RouteErrorPage />,
    // Shown while the first lazy page chunk loads.
    hydrateFallbackElement: <LoadingState className="min-h-dvh" />,
    children: [
      { path: '/', element: <RedirectHome /> },
      { path: '/login', element: <LoginPage /> },
      {
        element: <EmployeeLayout />,
        children: [
          {
            path: '/dashboard',
            lazy: async () => ({
              Component: (await import('../pages/employee/DashboardPage.tsx')).DashboardPage,
            }),
          },
          {
            path: '/clock-in',
            lazy: async () => ({
              Component: (await import('../pages/employee/ClockInPage.tsx')).ClockInPage,
            }),
          },
          {
            path: '/history',
            lazy: async () => ({
              Component: (await import('../pages/employee/HistoryPage.tsx')).HistoryPage,
            }),
          },
        ],
      },
      {
        path: '/hr',
        element: <HrLayout />,
        children: [
          { index: true, element: <RedirectHome /> },
          {
            path: 'employees',
            lazy: async () => ({
              Component: (await import('../pages/hr/EmployeesPage.tsx')).EmployeesPage,
            }),
          },
          {
            path: 'employees/new',
            lazy: async () => ({
              Component: (await import('../pages/hr/EmployeeFormPage.tsx')).EmployeeFormPage,
            }),
          },
          {
            path: 'employees/:id/edit',
            lazy: async () => ({
              Component: (await import('../pages/hr/EmployeeFormPage.tsx')).EmployeeFormPage,
            }),
          },
          {
            path: 'attendance',
            lazy: async () => ({
              Component: (await import('../pages/hr/AttendancePage.tsx')).AttendancePage,
            }),
          },
        ],
      },
      ...devRoutes,
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
