import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ReactNode,
} from 'react';
import { AlertTriangle, CheckCircle2, Info, Inbox, Search, X } from 'lucide-react';

/* ------------------------------------------------------------------ toasts */
type ToastKind = 'success' | 'error' | 'info';
type Toast = { id: number; message: string; kind: ToastKind };
type ToastApi = { notify: (message: string, kind?: ToastKind) => void };
const ToastContext = createContext<ToastApi>({ notify: () => undefined });

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const seq = useRef(0);
  const notify = useCallback((message: string, kind: ToastKind = 'success') => {
    const id = ++seq.current;
    setItems((prev) => [...prev.slice(-3), { id, message, kind }]);
    window.setTimeout(() => {
      setItems((prev) => prev.filter((t) => t.id !== id));
    }, kind === 'error' ? 6500 : 4000);
  }, []);
  const api = useMemo(() => ({ notify }), [notify]);
  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-wrap" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast ${t.kind === 'error' ? 'error' : ''}`}>
            {t.kind === 'error' ? <AlertTriangle /> : t.kind === 'info' ? <Info /> : <CheckCircle2 />}
            <span className="grow">{t.message}</span>
            <button aria-label="Dismiss" onClick={() => setItems((prev) => prev.filter((x) => x.id !== t.id))}>
              <X style={{ width: 14, height: 14 }} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
export const useToast = () => useContext(ToastContext);

/* ------------------------------------------------------------------ modal */
export function Modal({
  title, subtitle, children, footer, onClose, narrow,
}: {
  title: string; subtitle?: string; children: ReactNode; footer?: ReactNode;
  onClose: () => void; narrow?: boolean;
}) {
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = previous;
    };
  }, [onClose]);
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal ${narrow ? 'narrow' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Close dialog"><X /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  title, message, confirmLabel = 'Delete', busy, onConfirm, onClose, tone = 'danger',
}: {
  title: string; message: ReactNode; confirmLabel?: string; busy?: boolean;
  onConfirm: () => void; onClose: () => void; tone?: 'danger' | 'primary';
}) {
  return (
    <Modal
      title={title}
      narrow
      onClose={onClose}
      footer={(
        <>
          <button className="btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button className={`btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={busy}>
            {busy ? <span className="spinner" /> : null}{confirmLabel}
          </button>
        </>
      )}
    >
      <div style={{ fontSize: 13.5, lineHeight: 1.6 }}>{message}</div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ badges */
const GREEN = new Set(['published', 'approved', 'done', 'ok', 'stored', 'active', 'success', 'completed', 'yes', 'true', 'enabled']);
const AMBER = new Set(['pending', 'draft', 'queued', 'retry', 'retrying', 'running', 'partial', 'warn', 'warning']);
const RED = new Set(['rejected', 'failed', 'error', 'expired', 'archived', 'disabled', 'no', 'false', 'removed', 'cancelled', 'dead']);
const BLUE = new Set(['government', 'homepage', 'standard', 'admin', 'featured', 'central-government', 'news']);
const PURPLE = new Set(['premium', 'education', 'schemes', 'jobs', 'tourism', 'tripura-government']);

export function Badge({ value, tone }: { value: unknown; tone?: string }) {
  const text = String(value ?? '—');
  const key = text.toLowerCase().replace(/\s+/g, '-');
  const cls = tone || (GREEN.has(key) ? 'green' : AMBER.has(key) ? 'amber' : RED.has(key) ? 'red' : BLUE.has(key) ? 'blue' : PURPLE.has(key) ? 'purple' : 'neutral');
  return <span className={`badge ${cls}`}>{text.replace(/_/g, ' ')}</span>;
}

/* ------------------------------------------------------------------ states */
export function LoadingBlock({ label = 'Loading…' }: { label?: string }) {
  return <div className="loading"><span className="spinner" /> <span style={{ marginLeft: 8 }}>{label}</span></div>;
}

export function ErrorAlert({ message }: { message: string }) {
  return <div className="alert" role="alert"><AlertTriangle /> <div>{message}</div></div>;
}

export function EmptyState({ title = 'Nothing here yet', text, icon }: { title?: string; text?: string; icon?: ReactNode }) {
  return (
    <div className="empty">
      {icon || <Inbox />}
      <strong>{title}</strong>
      {text && <div style={{ fontSize: 12.5 }}>{text}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ pagination */
export function Pagination({
  page, limit, total, onPage,
}: { page: number; limit: number; total: number; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(total, page * limit);
  return (
    <div className="pagination">
      <span>
        {total === 0 ? 'No records' : `Showing ${from}–${to} of ${total.toLocaleString()}`}
      </span>
      <div className="pages">
        <button className="btn btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
        <span className="mono" style={{ padding: '0 4px' }}>{page} / {pages}</span>
        <button className="btn btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ inputs */
export function SearchInput({
  value, onChange, placeholder = 'Search…',
}: { value: string; onChange: (value: string) => void; placeholder?: string }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => { setDraft(value); }, [value]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (draft !== value) onChange(draft);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [draft, value, onChange]);
  return (
    <div className="search-box">
      <Search />
      <input
        type="search"
        value={draft}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => setDraft(e.target.value)}
      />
    </div>
  );
}
