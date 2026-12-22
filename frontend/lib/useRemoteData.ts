'use client';

import { useCallback, useEffect, useState } from 'react';
import { getToken } from './auth';

type Result<T> = { key: string; data: T | null; error: string; status: number };

/** Cancel superseded requests and never let an older response replace newer filters. */
export function useRemoteData<T>(url: string, authenticated = false) {
  const [attempt, setAttempt] = useState(0);
  const key = `${url}\n${attempt}`;
  const [result, setResult] = useState<Result<T>>({ key: '', data: null, error: '', status: 0 });
  const reload = useCallback(() => setAttempt(value => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let status = 0;
    const timeout = setTimeout(() => {
      if (!active) return;
      active = false;
      controller.abort();
      setResult({ key, data: null, error: 'The request took too long. Please try again.', status: 0 });
    }, 20000);

    async function load() {
      try {
        const token = authenticated ? getToken() : null;
        const response = await fetch(url, {
          signal: controller.signal,
          credentials: authenticated ? 'include' : 'same-origin',
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        status = response.status;
        if (!response.ok) throw new Error('Could not load content. Please try again.');
        const data = await response.json();
        if (active) setResult({ key, data, error: '', status });
      } catch (error) {
        if (active) setResult({ key, data: null, error: error instanceof Error ? error.message : 'Could not load content. Please try again.', status });
      } finally {
        clearTimeout(timeout);
      }
    }
    load();
    return () => { active = false; clearTimeout(timeout); controller.abort(); };
  }, [url, authenticated, key]);

  const loading = result.key !== key;
  return { data: loading ? null : result.data, error: loading ? '' : result.error, status: loading ? 0 : result.status, loading, reload };
}
