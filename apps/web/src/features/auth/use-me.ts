import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api.ts';
import type { Me } from '../../lib/types.ts';
import { useAuth } from './auth-context.ts';

export const meQueryKey = ['auth', 'me'] as const;

/** The signed-in user's account plus employee profile (name, department, ...). */
export function useMe() {
  const { session } = useAuth();
  return useQuery({
    queryKey: meQueryKey,
    queryFn: async () => (await api.get<Me>('/auth/me')).data,
    enabled: Boolean(session),
    staleTime: 5 * 60_000,
  });
}
