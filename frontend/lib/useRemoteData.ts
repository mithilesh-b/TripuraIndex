'use client';

import { ApiError, useApi } from './swr';

/**
 * SWR-backed data loader used by client views.
 * Preserves the existing loading/error/status/reload contract while gaining
 * request deduplication, shared caching, focus/reconnect revalidation and retries.
 */
export function useRemoteData<T>(url: string, authenticated = false) {
  const { data, error, isLoading, isValidating, mutate } = useApi<T>(url, { authenticated });
  const loading = !error && isLoading && data === undefined;
  const status = error instanceof ApiError ? error.status : error ? 0 : data !== undefined ? 200 : 0;

  return {
    data: data ?? null,
    error: loading ? '' : error ? (error instanceof Error && error.message ? error.message : 'Could not load content. Please try again.') : '',
    status: loading ? 0 : status,
    loading,
    reload: () => { void mutate(); },
    mutate,
    isValidating,
  };
}
