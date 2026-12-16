import { QueryClient } from '@tanstack/react-query';
import { getErrorStatus } from '../lib/api.ts';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // Retry once on network/5xx errors; a 4xx won't change on retry.
      retry: (failureCount, error) => {
        const status = getErrorStatus(error);
        if (status !== undefined && status < 500) return false;
        return failureCount < 1;
      },
    },
    mutations: { retry: false },
  },
});
