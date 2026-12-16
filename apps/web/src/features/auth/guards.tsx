import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import type { Role } from '../../lib/types.ts';
import { homePathFor, useAuth } from './auth-context.ts';

/**
 * Lets the route render only for a signed-in user with one of `roles`.
 * Signed-out users go to /login (and come back afterwards); signed-in users
 * with the wrong role go to their own home page. The API enforces the same
 * rules, so this is about navigation, not security.
 */
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { session } = useAuth();
  const location = useLocation();

  if (!session) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  if (!roles.includes(session.user.role)) {
    return <Navigate to={homePathFor(session.user.role)} replace />;
  }
  return children;
}

/** Sends a signed-in user from / or /login to their home page. */
export function RedirectHome() {
  const { session } = useAuth();
  return <Navigate to={session ? homePathFor(session.user.role) : '/login'} replace />;
}
