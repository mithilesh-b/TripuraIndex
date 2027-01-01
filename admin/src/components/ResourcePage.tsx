import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  api, ApiError, formatDate, qs, toDateInput, toDateTimeInput,
  type AdminMeta, type ListResponse, type MetaOption,
} from '../api';
import {
  Badge, ConfirmDialog, EmptyState, ErrorAlert, LoadingBlock, Modal, Pagination, SearchInput, useToast,
} from './ui';

export type FieldType = 'text' | 'textarea' | 'number' | 'select' | 'checkbox' | 'date' | 'datetime' | 'url' | 'json' | 'email';

export type FieldDef = {
  name: string;
  label: string;
  type?: FieldType;
  options?: MetaOption[];
  optionsKey?: keyof AdminMeta;
  required?: boolean;
  placeholder?: string;
  help?: string;
  full?: boolean;
  section?: string;
  defaultValue?: string | number | boolean;
  omitEmpty?: boolean;
};

export type ColumnDef = {
  key: string;
  label: string;
  width?: number | string;
  align?: 'left' | 'right';
  type?: 'text' | 'main' | 'badge' | 'date' | 'datetime' | 'link' | 'number' | 'bool';
  sub?: string;
  render?: (row: any) => ReactNode;
};

export type FilterDef = {
  name: string;
  label: string;
  options?: MetaOption[];
  optionsKey?: keyof AdminMeta;
};

export type RowActionContext = { reload: () => void; meta: AdminMeta | null };

export type ResourceConfig = {
  key: string;
  title: string;
  singular: string;
  description?: string;
  endpoint: string;
  columns: ColumnDef[];
  fields: FieldDef[];
  filters?: FilterDef[];
  searchPlaceholder?: string;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  rowActions?: (row: any, ctx: RowActionContext) => ReactNode;
  introActions?: ReactNode;
  emptyTitle?: string;
  emptyText?: string;
  limit?: number;
};

function optionsFor(def: { options?: MetaOption[]; optionsKey?: keyof AdminMeta }, meta: AdminMeta | null): MetaOption[] {
  if (def.options && def.options.length > 0) return def.options;
  if (def.optionsKey && meta) return meta[def.optionsKey] || [];
  return [];
}

function initialValue(field: FieldDef): any {
  if (field.defaultValue !== undefined) return field.defaultValue;
  return field.type === 'checkbox' ? false : '';
}

function recordToForm(fields: FieldDef[], record: any): Record<string, any> {
  const out: Record<string, any> = {};
  for (const field of fields) {
    const value = record?.[field.name];
    switch (field.type) {
      case 'checkbox':
        out[field.name] = Boolean(value);
        break;
      case 'date':
        out[field.name] = toDateInput(value);
        break;
      case 'datetime':
        out[field.name] = toDateTimeInput(value);
        break;
      case 'json':
        out[field.name] = value && typeof value === 'object' ? JSON.stringify(value, null, 2) : (value ?? '');
        break;
      case 'number':
        out[field.name] = value === null || value === undefined ? '' : String(value);
        break;
      default:
        out[field.name] = value === null || value === undefined ? '' : String(value);
    }
  }
  return out;
}

function emptyForm(fields: FieldDef[]): Record<string, any> {
  const out: Record<string, any> = {};
  for (const field of fields) out[field.name] = initialValue(field);
  return out;
}

function buildPayload(fields: FieldDef[], values: Record<string, any>): Record<string, any> {
  const payload: Record<string, any> = {};
  for (const field of fields) {
    const raw = values[field.name];
    const type = field.type || 'text';
    if (type === 'checkbox') {
      payload[field.name] = Boolean(raw);
      continue;
    }
    if (type === 'number') {
      if (raw === '' || raw === null || raw === undefined) {
        payload[field.name] = null;
      } else {
        const number = Number(raw);
        if (Number.isNaN(number)) throw new Error(`${field.label} must be a number`);
        payload[field.name] = number;
      }
      continue;
    }
    if (type === 'json') {
      const text = String(raw ?? '').trim();
      if (!text) {
        payload[field.name] = {};
      } else {
        try {
          const parsed = JSON.parse(text);
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            throw new Error('not an object');
          }
          payload[field.name] = parsed;
        } catch {
          throw new Error(`${field.label} must be a valid JSON object`);
        }
      }
      continue;
    }
    const text = raw === null || raw === undefined ? '' : String(raw);
    if (field.omitEmpty && text.trim() === '') continue;
    if (type === 'date' || type === 'datetime') {
      if (!text) {
        payload[field.name] = null;
      } else if (type === 'datetime') {
        const date = new Date(text);
        if (Number.isNaN(date.getTime())) throw new Error(`${field.label} is not a valid date/time`);
        payload[field.name] = date.toISOString();
      } else {
        payload[field.name] = text;
      }
      continue;
    }
    if (type === 'text' || type === 'textarea' || type === 'url' || type === 'email') {
      payload[field.name] = text.trim() === '' && type === 'url' ? null : text;
      continue;
    }
    payload[field.name] = text;
  }
  return payload;
}

function defaultCell(column: ColumnDef, row: any): ReactNode {
  if (column.render) return column.render(row);
  const value = column.key.split('.').reduce((acc, part) => (acc == null ? acc : acc[part]), row as any);
  if (column.type === 'main') {
    const subValue = column.sub
      ? column.sub.split('.').reduce((acc, part) => (acc == null ? acc : acc[part]), row as any)
      : null;
    return (
      <div className="cell-main">
        <span className="title-link" title={String(value ?? '')}>{value || '—'}</span>
        {subValue !== null && subValue !== undefined && subValue !== '' && (
          <div className="cell-sub" title={String(subValue)}>{String(subValue)}</div>
        )}
      </div>
    );
  }
  if (value === null || value === undefined || value === '') return <span style={{ color: 'var(--faint)' }}>—</span>;
  if (column.type === 'badge') return <Badge value={value} />;
  if (column.type === 'date') return formatDate(value);
  if (column.type === 'datetime') return formatDate(value, true);
  if (column.type === 'bool') return <Badge value={value ? 'yes' : 'no'} tone={value ? 'green' : 'neutral'} />;
  if (column.type === 'number') return Number(value).toLocaleString();
  if (column.type === 'link') {
    const href = String(value);
    if (!/^https?:\/\//i.test(href)) return href;
    let label = href;
    try { label = new URL(href).hostname.replace(/^www\./, ''); } catch { /* keep href */ }
    return <a href={href} target="_blank" rel="noreferrer noopener" style={{ color: 'var(--accent)', fontWeight: 600 }}>{label}</a>;
  }
  return String(value);
}

export function ResourcePage({ config, meta, onMetaRefresh }: {
  config: ResourceConfig;
  meta: AdminMeta | null;
  onMetaRefresh?: () => void;
}) {
  const toast = useToast();
  const fields = config.fields;
  const limit = config.limit ?? 25;
  const [data, setData] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [editor, setEditor] = useState<{ mode: 'create' | 'edit'; row?: any } | null>(null);
  const [values, setValues] = useState<Record<string, any>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<any | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  // Reset state when switching resources.
  useEffect(() => {
    setData([]); setTotal(0); setPage(1); setQuery(''); setFilters({}); setError('');
    setEditor(null); setDeleting(null); setLoading(true);
  }, [config.endpoint]);

  const filterSignature = JSON.stringify(filters);
  const load = useCallback(async () => {
    setBusy(true);
    try {
      const pageData = await api<ListResponse>(config.endpoint + qs({
        q: query || undefined, page, limit, ...filters,
      }));
      setData(pageData.items || []);
      setTotal(pageData.total || 0);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load records');
    } finally {
      setLoading(false);
      setBusy(false);
    }
  }, [config.endpoint, query, page, limit, filterSignature]);

  useEffect(() => {
    if (!loading || data.length === 0) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  const reload = useCallback(() => { load(); }, [load]);

  const openCreate = () => {
    setValues(emptyForm(fields));
    setFormError('');
    setEditor({ mode: 'create' });
  };

  const openEdit = async (row: any) => {
    setFormError('');
    try {
      setBusy(true);
      const detail = await api<any>(`${config.endpoint}/${encodeURIComponent(row.id)}`);
      setValues(recordToForm(fields, detail));
      setEditor({ mode: 'edit', row: detail });
    } catch (err) {
      toast.notify(err instanceof Error ? err.message : 'Could not load record', 'error');
    } finally {
      setBusy(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editor) return;
    let payload: Record<string, any>;
    try {
      payload = buildPayload(fields, values);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Invalid value');
      return;
    }
    for (const field of fields) {
      if (!field.required) continue;
      if (field.type === 'checkbox') continue;
      const value = payload[field.name];
      if (value === null || value === undefined || value === '') {
        setFormError(`${field.label} is required.`);
        return;
      }
    }
    setSaving(true);
    setFormError('');
    try {
      if (editor.mode === 'create') {
        await api(config.endpoint, { method: 'POST', body: payload });
        toast.notify(`${config.singular} created.`);
      } else {
        await api(`${config.endpoint}/${encodeURIComponent(editor.row.id)}`, { method: 'PATCH', body: payload });
        toast.notify(`${config.singular} updated.`);
      }
      setEditor(null);
      onMetaRefresh?.();
      await load();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await api(`${config.endpoint}/${encodeURIComponent(deleting.id)}`, { method: 'DELETE' });
      toast.notify(`${config.singular} deleted.`);
      setDeleting(null);
      onMetaRefresh?.();
      if (data.length === 1 && page > 1) setPage(page - 1);
      else await load();
    } catch (err) {
      toast.notify(err instanceof Error ? err.message : 'Could not delete record', 'error');
    } finally {
      setDeleteBusy(false);
    }
  };

  const actions = useMemo(
    () => config.rowActions ? config.rowActions as ResourceConfig['rowActions'] : undefined,
    [config.rowActions],
  );

  const setFilter = (name: string, value: string) => {
    setPage(1);
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const closeEditor = () => { if (!saving) setEditor(null); };
  const showActions = config.canEdit !== false || config.canDelete !== false || Boolean(actions);

  return (
    <div>
      <div className="page-intro">
        <div>
          <h2>{config.title}</h2>
          {config.description && <p>{config.description}</p>}
        </div>
        <div className="page-actions">
          {config.introActions}
          <button className="btn" onClick={() => load()} disabled={busy} title="Refresh">
            <RefreshCw /> Refresh
          </button>
          {config.canCreate !== false && (
            <button className="btn btn-primary" onClick={openCreate}><Plus /> New {config.singular.toLowerCase()}</button>
          )}
        </div>
      </div>

      {error && <ErrorAlert message={error} />}

      <div className="card">
        <div className="toolbar">
          <SearchInput
            value={query}
            onChange={(value) => { setPage(1); setQuery(value); }}
            placeholder={config.searchPlaceholder || `Search ${config.title.toLowerCase()}…`}
          />
          {(config.filters || []).map((filter) => {
            const options = optionsFor(filter, meta);
            return (
              <select
                key={filter.name}
                aria-label={filter.label}
                value={filters[filter.name] || ''}
                onChange={(e) => setFilter(filter.name, e.target.value)}
              >
                <option value="">All {filter.label.toLowerCase()}</option>
                {options.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
              </select>
            );
          })}
          {busy && !loading && <span className="spinner" title="Refreshing" />}
        </div>

        {loading ? <LoadingBlock /> : data.length === 0 ? (
          <EmptyState
            title={query || Object.values(filters).some(Boolean) ? 'No matching records' : (config.emptyTitle || 'Nothing here yet')}
            text={query || Object.values(filters).some(Boolean) ? 'Try clearing the search or filters.' : config.emptyText}
          />
        ) : (
          <div className="table-wrap" style={{ opacity: busy ? 0.65 : 1, transition: 'opacity 0.12s' }}>
            <table className="data">
              <thead>
                <tr>
                  {config.columns.map((column) => (
                    <th key={column.key} style={{ width: column.width, textAlign: column.align }}>{column.label}</th>
                  ))}
                  {showActions && <th style={{ textAlign: 'right', width: 168 }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {data.map((row) => (
                  <tr key={row.id || row.slug}>
                    {config.columns.map((column) => (
                      <td key={column.key} style={{ textAlign: column.align }}>{defaultCell(column, row)}</td>
                    ))}
                    {showActions && (
                      <td>
                        <div className="cell-actions">
                          {actions?.(row, { reload, meta })}
                          {config.canEdit !== false && (
                            <button className="btn btn-sm" onClick={() => openEdit(row)} title="Edit">
                              <Pencil /> Edit
                            </button>
                          )}
                          {config.canDelete !== false && (
                            <button className="btn btn-sm btn-danger" onClick={() => setDeleting(row)} title="Delete">
                              <Trash2 />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!loading && <Pagination page={page} limit={limit} total={total} onPage={setPage} />}
      </div>

      {editor && (
        <Modal
          title={editor.mode === 'create' ? `New ${config.singular.toLowerCase()}` : `Edit ${config.singular.toLowerCase()}`}
          subtitle={editor.mode === 'edit' ? (editor.row?.title || editor.row?.name || editor.row?.id) : `Fields marked with * are required.`}
          onClose={closeEditor}
          footer={(
            <>
              <div className="left">{editor.mode === 'edit' && editor.row?.slug ? <>Slug: <span className="mono">{editor.row.slug}</span></> : null}</div>
              <button type="button" className="btn" onClick={closeEditor} disabled={saving}>Cancel</button>
              <button type="submit" form="resource-form" className="btn btn-primary" disabled={saving}>
                {saving ? <span className="spinner" /> : null}
                {editor.mode === 'create' ? `Create ${config.singular.toLowerCase()}` : 'Save changes'}
              </button>
            </>
          )}
        >
          <form id="resource-form" onSubmit={submit} noValidate>
            <div className="form-grid">
              {fields.map((field, index) => {
                const options = optionsFor(field, meta);
                const value = values[field.name];
                const sectionHeading = field.section && field.section !== fields[index - 1]?.section
                  ? <div className="form-section">{field.section}</div>
                  : null;
                const id = `field-${field.name}`;
                let control: ReactNode;
                if (field.type === 'textarea' || field.type === 'json') {
                  control = (
                    <textarea
                      id={id}
                      rows={field.type === 'json' ? 5 : 3}
                      value={value ?? ''}
                      placeholder={field.placeholder}
                      style={field.type === 'json' ? { fontFamily: 'var(--font-mono)', fontSize: 12 } : undefined}
                      onChange={(e) => setValues((prev) => ({ ...prev, [field.name]: e.target.value }))}
                    />
                  );
                } else if (field.type === 'select') {
                  control = (
                    <select
                      id={id}
                      value={value ?? ''}
                      onChange={(e) => setValues((prev) => ({ ...prev, [field.name]: e.target.value }))}
                    >
                      <option value="">{field.required ? 'Select…' : '— None —'}</option>
                      {options.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                    </select>
                  );
                } else if (field.type === 'checkbox') {
                  return (
                    <div key={field.name} className={`field check ${field.full ? 'full' : ''}`}>
                      {sectionHeading}
                      <input
                        id={id}
                        type="checkbox"
                        checked={Boolean(value)}
                        onChange={(e) => setValues((prev) => ({ ...prev, [field.name]: e.target.checked }))}
                      />
                      <label htmlFor={id}>{field.label}</label>
                      {field.help && <span className="help" style={{ width: '100%' }}>{field.help}</span>}
                    </div>
                  );
                } else {
                  const inputType = field.type === 'datetime' ? 'datetime-local'
                    : field.type === 'date' ? 'date'
                      : field.type === 'number' ? 'number'
                        : field.type === 'url' ? 'url'
                          : field.type === 'email' ? 'email'
                            : 'text';
                  control = (
                    <input
                      id={id}
                      type={inputType}
                      step={field.type === 'number' ? 'any' : undefined}
                      value={value ?? ''}
                      placeholder={field.placeholder}
                      onChange={(e) => setValues((prev) => ({ ...prev, [field.name]: e.target.value }))}
                    />
                  );
                }
                return (
                  <div key={field.name} className={`field ${field.full || field.type === 'textarea' || field.type === 'json' ? 'full' : ''}`}>
                    {sectionHeading}
                    <label htmlFor={id}>{field.label}{field.required && <span className="req">*</span>}</label>
                    {control}
                    {field.help && <span className="help">{field.help}</span>}
                  </div>
                );
              })}
            </div>
            {formError && <div className="alert form-error" role="alert">{formError}</div>}
          </form>
        </Modal>
      )}

      {deleting && (
        <ConfirmDialog
          title={`Delete ${config.singular.toLowerCase()}?`}
          message={(
            <>
              <strong>{deleting.title || deleting.name || deleting.slug || deleting.id}</strong>
              <p style={{ marginTop: 8, color: 'var(--muted)' }}>
                This permanently removes the record and its related panel data. This action cannot be undone.
              </p>
            </>
          )}
          confirmLabel="Delete permanently"
          busy={deleteBusy}
          onClose={() => { if (!deleteBusy) setDeleting(null); }}
          onConfirm={confirmDelete}
        />
      )}
    </div>
  );
}
