import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useToast } from '../../components/ui/index.ts';
import { api, SESSION_EXPIRED_EVENT } from '../../lib/api.ts';
import { clearSession, readSession, writeSession, type Session } from '../../lib/session.ts';
import type { LoginResponse } from '../../lib/types.ts';
import { AuthContext, type AuthContextValue } from './auth-context.ts';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(readSession);
  const queryClient = useQueryClient();
  const toast = useToast();

  const logout = useCallback(() => {
    clearSession();
    setSession(null);
    // Drop every cached response so the next user starts clean.
    queryClient.clear();
  }, [queryClient]);

  // The axios interceptor fires this on any 401 from a signed-in request.
  useEffect(() => {
    const onExpired = () => {
      setSession(null);
      queryClient.clear();
      toast.info('Your session has ended. Sign in again to continue.');
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [queryClient, toast]);

  // Sign out on the dot when the token's lifetime runs out while the tab is open.
  useEffect(() => {
    if (!session) return;
    const remaining = session.expiresAt - Date.now();
    const timer = window.setTimeout(
      () => window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT)),
      // setTimeout overflows past ~24.8 days; tokens here last hours.
      Math.min(Math.max(remaining, 0), 2_147_000_000),
    );
    return () => window.clearTimeout(timer);
  }, [session]);

  // Keep tabs in sync: signing out in one tab signs out the others.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === 'dexa.session') setSession(readSession());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const { data } = await api.post<LoginResponse>('/auth/login', { email, password });
      const next: Session = {
        accessToken: data.accessToken,
        expiresAt: Date.now() + data.expiresIn * 1000,
        user: data.user,
      };
      queryClient.clear();
      writeSession(next);
      setSession(next);
      return next;
    },
    [queryClient],
  );

  const value = useMemo<AuthContextValue>(
    () => ({ session, login, logout }),
    [session, login, logout],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
