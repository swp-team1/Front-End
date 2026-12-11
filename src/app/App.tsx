import { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { isCancel } from 'axios';
import { RouterProvider } from 'react-router-dom';
import { router } from '@/app/router';
import { useAuthStore } from '@/features/auth/store/authStore';
import { ApiClientError } from '@/shared/types/api';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      retry: (failures, error) =>
        failures < 1 &&
        !isCancel(error) &&
        !(error instanceof ApiClientError && (error.code === 401 || error.code === 403)),
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  useEffect(
    () =>
      useAuthStore.subscribe((session, previous) => {
        if (
          session.sessionId !== previous.sessionId ||
          session.user?.role !== previous.user?.role
        ) {
          queryClient.clear();
        }
      }),
    [],
  );

  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
