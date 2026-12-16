import { createContext, useContext } from 'react';
import type { Session } from '../../lib/session.ts';
import type { Role } from '../../lib/types.ts';

export interface AuthContextValue {
  session: Session | null;
  login: (email: string, password: string) => Promise<Session>;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}

/** Landing page for each role after sign-in. */
export function homePathFor(role: Role): string {
  return role === 'HR_ADMIN' ? '/hr/employees' : '/dashboard';
}
