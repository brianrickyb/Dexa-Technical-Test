import { lazy, Suspense } from 'react';
import { createBrowserRouter, type RouteObject } from 'react-router';
import { EmployeeLayout, HrLayout } from '../components/layout/portals.tsx';
import { LoadingState } from '../components/ui/index.ts';
import { RedirectHome } from '../features/auth/guards.tsx';
import { LoginPage } from '../features/auth/LoginPage.tsx';
import { NotFoundPage } from '../pages/NotFoundPage.tsx';
import { Placeholder } from '../pages/Placeholder.tsx';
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
    children: [
      { path: '/', element: <RedirectHome /> },
      { path: '/login', element: <LoginPage /> },
      {
        element: <EmployeeLayout />,
        children: [
          {
            path: '/dashboard',
            element: <Placeholder title="Today" description="Your attendance status for today." />,
          },
          {
            path: '/clock-in',
            element: (
              <Placeholder title="Clock in" description="Record today's attendance with a photo." />
            ),
          },
          {
            path: '/history',
            element: <Placeholder title="History" description="Your past clock-ins." />,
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
            element: <Placeholder title="Employees" description="Employee master data." />,
          },
          {
            path: 'attendance',
            element: (
              <Placeholder title="Attendance" description="Clock-ins across all employees." />
            ),
          },
        ],
      },
      ...devRoutes,
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
