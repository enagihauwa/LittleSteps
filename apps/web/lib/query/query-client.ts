import { QueryClient } from "@tanstack/react-query";

import { isApiError } from "@/services/api-error";

export const MAX_READ_RETRIES = 2;

/**
 * Automatic retry applies to READS only (every query is a GET) and only for failures that may pass
 * by themselves: no connection, timeouts and server errors. A 4xx (not found, forbidden, invalid)
 * will fail the same way again, so it is never retried. Writes (mutations) are never retried
 * automatically, because repeating a POST could do the thing twice.
 */
export function shouldRetryRead(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_READ_RETRIES) return false;
  return isApiError(error) ? error.isTransient : false;
}

/** 1 s, 2 s, then capped at 4 s. */
export function readRetryDelay(attempt: number): number {
  return Math.min(1000 * 2 ** attempt, 4000);
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: shouldRetryRead,
        retryDelay: readRetryDelay,
        staleTime: 30_000,
        // A child mid-game must never see content jump because the tab regained focus.
        refetchOnWindowFocus: false,
      },
      mutations: { retry: false },
    },
  });
}
