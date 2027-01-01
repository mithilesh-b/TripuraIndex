import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pencil, Play, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { api, formatDate, type AdminMeta } from '../api';
import {
  Badge, ConfirmDialog, EmptyState, ErrorAlert, LoadingBlock, Modal, SearchInput, useToast,
} from './ui';

type Source = {
  id: string;
  name: string;
  url: string;
  kind: string;
  method: string;
  trust: number;
  enabled: boolean;
  interval_minutes?: number;
  last_run_at?: string | null;
  last_status?: string | null;
  notes?: string | null;
};

type FormValues = {
  name: string;
  url: string;
  kind: string;
  method: string;
  trust: string;
  interval_minutes: string;
  enabled: boolean;
  notes: string;
};

const emptyForm = (): FormValues => ({
  name: '', url: '', kind: 'news', method: 'rss', trust: '50', interval_minutes: '60', enabled: true, notes: '',
});

export function SourcesPage({ meta, onMetaRefresh }: { meta: AdminMeta | null; onMetaRefresh?: () => void }) {
  const toast = useToast();
  const [sources, setSources] = useState<Source[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState('');
  const [editor, setEditor] = useState<{ mode: 'create' | 'edit'; source?: Source } | null>(null);
  const [values, setValues] = useState<FormValues>(emptyForm());
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Source | null>(null);

  const load = useCallback(async () => {
    setBusy('load');
    setError('');
    try {
      const rows = await api<Source[]>('/api/admin/sources');
      setSources(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load sources');
    } finally {
      setLoading(false);
      setBusy('');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return sources.filter((source) => {
      if (kindFilter && source.kind !== kindFilter) return false;
      if (!needle) return true;
      return [source.name, source.url, source.kind, source.method, source.last_status]
        .some((value) => String(value || '').toLowerCase().includes(needle));
    });
  }, [sources, query, kindFilter]);

  const toggle = async (source: Source) => {
    setBusy(`toggle-${source.id}`);
    try {
      const updated = await api<Source>(`/api/admin/sources/${source.id}/toggle`, { method: 'POST' });
      setSources((prev) => prev.map((row) => (row.id === source.id ? { ...row, ...updated } : row)));
      toast.notify(`${updated.name} ${updated.enabled ? 'enabled' : 'disabled'}.`);
    } catch (err) {
      toast.notify(err instanceof Error ? err.message : 'Could not toggle source', 'error');
    } finally {
      setBusy('');
    }
  };

  const collect = async (source: Source) => {
    setBusy(`collect-${source.id}`);
    try {
      const result = await api<any>(`/api/admin/collect/${source.id}`, { method: 'POST' });
      toast.notify(`Collection queued for ${source.name}${result?.mode ? ` (${result.mode})` : ''}.`);
      window.setTimeout(() => { load(); }, 1500);
    } catch (err) {
      toast.notify(err instanceof Error ? err.message : 'Could not start collection', 'error');
    } finally {
      setBusy('');
    }
  };

  const openCreate = () => {
    setValues(emptyForm());
    setFormError('');
    setEditor({ mode: 'create' });
  };

  const openEdit = (source: Source) => {
    setValues({
      name: source.name || '',
      url: source.url || '',
      kind: source.kind || 'news',
      method: source.method || 'rss',
      trust: String(source.trust ?? 50),
      interval_minutes: String(source.interval_minutes ?? 60),
      enabled: Boolean(source.enabled),
      notes: source.notes || '',
    });
    setFormError('');
    setEditor({ mode: 'edit', source });
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editor) return;
    if (!values.name.trim()) { setFormError('Name is required.'); return; }
    if (!/^https?:\/\//i.test(values.url.trim())) { setFormError('URL must start with http:// or https://.'); return; }
    const trust = Number(values.trust);
    if (!Number.isFinite(trust) || trust < 0 || trust > 100) { setFormError('Trust must be between 0 and 100.'); return; }
    const interval = Number(values.interval_minutes);
    if (!Number.isFinite(interval) || interval < 30 || interval > 10080) { setFormError('Interval must be between 30 and 10080 minutes.'); return; }
    const payload = {
      name: values.name.trim(),
      url: values.url.trim(),
      kind: values.kind,
      method: values.method,
      trust,
      interval_minutes: interval,
      enabled: values.enabled,
      notes: values.notes.trim(),
    };
    setSaving(true);
    setFormError('');
    try {
      if (editor.mode === 'create') {
        const created = await api<Source>('/api/admin/sources', { method: 'POST', body: payload });
        await api(`/api/admin/sources/${created.id}`, { method: 'PATCH', body: payload }).catch(() => undefined);
        toast.notify('Source created.');
      } else if (editor.source) {
        await api(`/api/admin/sources/${editor.source.id}`, { method: 'PATCH', body: payload });
        toast.notify('Source updated.');
      }
      setEditor(null);
      onMetaRefresh?.();
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save source');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy('delete');
    try {
      await api(`/api/admin/sources/${deleting.id}`, { method: 'DELETE' });
      toast.notify('Source deleted.');
      setDeleting(null);
      onMetaRefresh?.();
      await load();
    } catch (err) {
      toast.notify(err instanceof Error ? err.message : 'Could not delete source', 'error');
    } finally {
      setBusy('');
    }
  };

  return (
    <div>
      <div className="page-intro">
        <div>
          <h2>Sources</h2>
          <p>Official and partner sources used for collection. Disable a source to pause collection without losing its history.</p>
        </div>
        <div className="page-actions">
          <button className="btn" onClick={() => load()} disabled={busy === 'load'}><RefreshCw /> Refresh</button>
          <button className="btn btn-primary" onClick={openCreate}><Plus /> New source</button>
        </div>
      </div>

      {error && <ErrorAlert message={error} />}

      <div className="card">
        <div className="toolbar">
          <SearchInput value={query} onChange={setQuery} placeholder="Search sources…" />
          <select value={kindFilter} onChange={(e) => setKindFilter(e.target.value)} aria-label="Filter by kind">
            <option value="">All kinds</option>
            {(meta?.source_kinds || []).map((kind) => <option key={kind.value} value={kind.value}>{kind.label}</option>)}
          </select>
          <span className="mono" style={{ marginLeft: 'auto' }}>{filtered.length} of {sources.length} sources</span>
        </div>

        {loading ? <LoadingBlock label="Loading sources…" /> : filtered.length === 0 ? (
          <EmptyState title="No sources found" text={query ? 'Try a different search.' : 'Add a source to start collecting.'} />
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th style={{ width: '30%' }}>Source</th>
                  <th>Kind</th>
                  <th>Method</th>
                  <th style={{ textAlign: 'right' }}>Trust</th>
                  <th>Every</th>
                  <th>Last run</th>
                  <th>Status</th>
                  <th>State</th>
                  <th style={{ textAlign: 'right', width: 236 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((source) => (
                  <tr key={source.id}>
                    <td>
                      <div className="cell-main">
                        <span className="title-link" title={source.name}>{source.name}</span>
                        <div className="cell-sub" title={source.url}>{source.url}</div>
                      </div>
                    </td>
                    <td><Badge value={source.kind} /></td>
                    <td><Badge value={source.method} tone="neutral" /></td>
                    <td style={{ textAlign: 'right' }} className="mono">{source.trust}</td>
                    <td className="mono">{source.interval_minutes ?? 60}m</td>
                    <td className="mono">{formatDate(source.last_run_at, true)}</td>
                    <td>{source.last_status ? <Badge value={source.last_status} /> : <span style={{ color: 'var(--faint)' }}>—</span>}</td>
                    <td>
                      <button
                        className={`badge ${source.enabled ? 'green' : 'neutral'}`}
                        style={{ border: 0, cursor: 'pointer' }}
                        onClick={() => toggle(source)}
                        disabled={busy === `toggle-${source.id}`}
                        title={source.enabled ? 'Click to disable' : 'Click to enable'}
                      >
                        {source.enabled ? 'enabled' : 'disabled'}
                      </button>
                    </td>
                    <td>
                      <div className="cell-actions">
                        <button className="btn btn-sm" onClick={() => collect(source)} disabled={busy === `collect-${source.id}`} title="Queue a collection run">
                          {busy === `collect-${source.id}` ? <span className="spinner" /> : <Play />} Collect
                        </button>
                        <button className="btn btn-sm" onClick={() => openEdit(source)} title="Edit source"><Pencil /></button>
                        <button className="btn btn-sm btn-danger" onClick={() => setDeleting(source)} title="Delete source"><Trash2 /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editor && (
        <Modal
          title={editor.mode === 'create' ? 'New source' : 'Edit source'}
          subtitle={editor.mode === 'edit' ? editor.source?.name : 'Sources must be public http(s) URLs; private network addresses are blocked.'}
          onClose={() => { if (!saving) setEditor(null); }}
          footer={(
            <>
              <button className="btn" onClick={() => setEditor(null)} disabled={saving}>Cancel</button>
              <button type="submit" form="source-form" className="btn btn-primary" disabled={saving}>
                {saving ? <span className="spinner" /> : null}{editor.mode === 'create' ? 'Create source' : 'Save changes'}
              </button>
            </>
          )}
        >
          <form id="source-form" onSubmit={submit} noValidate>
            <div className="form-grid">
              <div className="field full">
                <label htmlFor="source-name">Name<span className="req">*</span></label>
                <input id="source-name" value={values.name} onChange={(e) => setValues({ ...values, name: e.target.value })} />
              </div>
              <div className="field full">
                <label htmlFor="source-url">URL<span className="req">*</span></label>
                <input id="source-url" type="url" value={values.url} placeholder="https://…" onChange={(e) => setValues({ ...values, url: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="source-kind">Kind</label>
                <select id="source-kind" value={values.kind} onChange={(e) => setValues({ ...values, kind: e.target.value })}>
                  {(meta?.source_kinds || []).map((kind) => <option key={kind.value} value={kind.value}>{kind.label}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="source-method">Method</label>
                <select id="source-method" value={values.method} onChange={(e) => setValues({ ...values, method: e.target.value })}>
                  {(meta?.source_methods || []).map((method) => <option key={method.value} value={method.value}>{method.label}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="source-trust">Trust score (0–100)</label>
                <input id="source-trust" type="number" min={0} max={100} value={values.trust} onChange={(e) => setValues({ ...values, trust: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="source-interval">Collection interval (minutes)</label>
                <input id="source-interval" type="number" min={30} max={10080} value={values.interval_minutes} onChange={(e) => setValues({ ...values, interval_minutes: e.target.value })} />
              </div>
              <div className="field check full">
                <input id="source-enabled" type="checkbox" checked={values.enabled} onChange={(e) => setValues({ ...values, enabled: e.target.checked })} />
                <label htmlFor="source-enabled">Collection enabled</label>
              </div>
              <div className="field full">
                <label htmlFor="source-notes">Notes</label>
                <textarea id="source-notes" rows={3} value={values.notes} onChange={(e) => setValues({ ...values, notes: e.target.value })} />
              </div>
            </div>
            {formError && <div className="alert form-error" role="alert">{formError}</div>}
          </form>
        </Modal>
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete source?"
          message={(
            <>
              <strong>{deleting.name}</strong>
              <p style={{ marginTop: 8, color: 'var(--muted)' }}>
                Sources registered in the ingestion pipeline or referenced by collected records cannot be deleted — disable them instead.
              </p>
            </>
          )}
          confirmLabel="Delete source"
          busy={busy === 'delete'}
          onClose={() => { if (busy !== 'delete') setDeleting(null); }}
          onConfirm={confirmDelete}
        />
      )}
    </div>
  );
}
