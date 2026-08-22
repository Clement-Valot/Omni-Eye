// frontend/src/lib/queryClient.ts
import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 min
      retry: (failureCount, error) => {
        // Ne pas retry sur les 401/403
        if (error instanceof Error && 'status' in error) {
          const status = (error as Error & { status: number }).status
          if (status === 401 || status === 403) return false
        }
        return failureCount < 2
      },
    },
    mutations: {
      retry: false,
    },
  },
})
