// In production the admin app calls its own origin so session cookies stay first-party.
// On the Vercel admin deployment, /api/* is proxied to api.tripuraindex.in by admin/vercel.json.
const configuredApi = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const isVercelHost = typeof window !== 'undefined' && window.location.hostname.endsWith('.vercel.app');
export const API_BASE = isVercelHost
  ? ''
  : configuredApi || (import.meta.env.DEV ? 'http://localhost:8000' : '');

export class ApiError extends Error {
  status: number;
  detail: unknown;
  constructor(message: string, status: number, detail?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

function describeDetail(detail: unknown, fallback: string): string {
  if (!detail) return fallback;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object') {
          const d = item as { loc?: unknown[]; msg?: string };
          const loc = Array.isArray(d.loc) ? d.loc.filter((p) => p !== 'body').join('.') : '';
          return loc ? `${loc}: ${d.msg || 'Invalid value'}` : d.msg || 'Invalid value';
        }
        return String(item);
      })
      .join('; ');
  }
  if (typeof detail === 'object' && detail !== null && 'message' in detail) {
    return String((detail as { message: unknown }).message);
  }
  return fallback;
}

type FetchOptions = Omit<RequestInit, 'body'> & { body?: unknown; raw?: boolean };

export async function api<T = any>(path: string, options: FetchOptions = {}): Promise<T> {
  const { body, raw, headers, ...rest } = options;
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  const init: RequestInit = {
    credentials: 'include',
    cache: 'no-store',
    ...rest,
    headers: {
      ...(isForm ? {} : body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(headers || {}),
    },
  };
  if (body !== undefined) {
    init.body = isForm ? (body as FormData) : JSON.stringify(body);
  }
  let response: Response;
  try {
    response = await fetch(API_BASE + path, init);
  } catch {
    throw new ApiError('Cannot reach the Tripura Index API. Is the backend running?', 0);
  }
  if (!response.ok) {
    let detail: unknown = undefined;
    let fallback = response.statusText || `Request failed (${response.status})`;
    try {
      const data = await response.json();
      detail = data?.detail ?? data?.error ?? data;
      fallback = describeDetail(detail, fallback);
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(describeDetail(detail, fallback), response.status, detail);
  }
  if (raw) return response as unknown as T;
  if (response.status === 204) return undefined as T;
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return (await response.text()) as unknown as T;
  }
  return (await response.json()) as T;
}

export function qs(params: Record<string, string | number | boolean | null | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  }
  const out = search.toString();
  return out ? `?${out}` : '';
}

export async function apiBlobUrl(path: string): Promise<string> {
  const response = await api<Response>(path, { raw: true });
  const blob = await response.blob();
  return URL.createObjectURL(blob);
}

export type User = {
  id: string;
  email: string;
  name?: string | null;
  role: string;
  lang?: string;
  auth_provider?: string;
  email_verified?: boolean;
  avatar_url?: string | null;
};

export type SessionResponse = { token?: string; user: User };

export type MetaOption = { value: string; label: string };
export type AdminMeta = {
  sources: MetaOption[];
  advertisers: MetaOption[];
  districts: MetaOption[];
  news_categories: MetaOption[];
  ad_categories: MetaOption[];
  news_sections: MetaOption[];
  job_categories: MetaOption[];
  job_statuses: MetaOption[];
  news_statuses: MetaOption[];
  ad_statuses: MetaOption[];
  content_statuses: MetaOption[];
  translation_statuses: MetaOption[];
  job_types: MetaOption[];
  plans: MetaOption[];
  placements: MetaOption[];
  roles: MetaOption[];
  source_kinds: MetaOption[];
  source_methods: MetaOption[];
  notice_types: MetaOption[];
  ingestion_adapters: MetaOption[];
  languages: MetaOption[];
  category_kinds: MetaOption[];
};

export type ListResponse<T = any> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
};

export function formatDate(value: unknown, withTime = false): string {
  if (!value) return '—';
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

export function toDateInput(value: unknown): string {
  if (!value) return '';
  const text = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

export function toDateTimeInput(value: unknown): string {
  if (!value) return '';
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
