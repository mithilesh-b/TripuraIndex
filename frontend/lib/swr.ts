'use client';

import { useCallback } from 'react';
import useSWR, { type SWRConfiguration } from 'swr';
import { getToken } from './auth';

export const API_BASE = ((process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:8000' : '')).replace(/\/+$/, ''));

export class ApiError extends Error {
  status: number;
  info: unknown;

  constructor(message: string, status = 0, info: unknown = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.info = info;
  }
}

type FetchOptions = {
  authenticated?: boolean;
  timeoutMs?: number;
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
};

/** Shared JSON fetcher for SWR: timeout, auth header/cookies and readable API errors. */
export async function apiFetcher<T = any>(url: string, options: FetchOptions = {}): Promise<T> {
  const { authenticated = false, timeoutMs = 20000 } = options;
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const token = authenticated ? getToken() : null;
    const response = await fetch(url, {
      method: options.method,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
      credentials: authenticated ? 'include' : 'same-origin',
      headers: {
        Accept: 'application/json',
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    });

    const contentType = response.headers.get('content-type') || '';
    let data: any = null;
    if (contentType.includes('application/json')) {
      data = await response.json().catch(() => null);
    } else {
      const text = await response.text().catch(() => '');
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = text;
        }
      }
    }

    if (!response.ok) {
      const detail = data && typeof data === 'object' && typeof data.detail === 'string' ? data.detail : '';
      throw new ApiError(detail || 'Could not load content. Please try again.', response.status, data);
    }
    return data as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (timedOut) throw new ApiError('The request took too long. Please try again.', 0);
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError('The request was cancelled.', 0);
    }
    throw new ApiError('Could not load content. Please try again.', 0);
  } finally {
    clearTimeout(timer);
  }
}

/** Global SWR defaults: dedupe bursts of requests, revalidate stale data on focus/reconnect. */
export const swrConfig: SWRConfiguration = {
  dedupingInterval: 15000,
  focusThrottleInterval: 30000,
  revalidateOnFocus: false,
  revalidateOnReconnect: true,
  errorRetryCount: 2,
  errorRetryInterval: 1500,
  shouldRetryOnError: error => {
    if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
      return error.status === 408 || error.status === 429;
    }
    return true;
  },
};

type ApiConfig<T> = SWRConfiguration<T> & { authenticated?: boolean };

/** Typed SWR hook backed by the shared JSON fetcher. Pass null to pause fetching. */
export function useApi<T = any>(key: string | null, config: ApiConfig<T> = {}) {
  const { authenticated = false, ...swrOptions } = config;
  const fetcher = useCallback((url: string) => apiFetcher<T>(url, { authenticated }), [authenticated]);
  return useSWR<T>(key, fetcher, swrOptions);
}
