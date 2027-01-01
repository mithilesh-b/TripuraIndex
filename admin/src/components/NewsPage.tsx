import { useCallback, useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, Link2, RefreshCw, Trash2, Upload } from 'lucide-react';
import { api, apiBlobUrl, formatDate, type AdminMeta } from '../api';
import { Badge, ConfirmDialog, ErrorAlert, Modal, useToast } from './ui';
import { ResourcePage, type ResourceConfig } from './ResourcePage';

type ImageRecord = {
  id: string;
  title: string;
  slug: string;
  source_url: string;
  publisher?: string;
  image_status?: string;
  image_url?: string;
  image_credit?: string;
  image_source?: string;
  image_alt_text?: string;
  has_stored_image?: boolean;
  stored_image?: {
    content_type: string;
    byte_size: number;
    width?: number | null;
    height?: number | null;
    sha256: string;
    source_url?: string | null;
    fetched_at?: string | null;
  } | null;
};

function ImageManager({ newsId, onClose, onChanged }: { newsId: string; onClose: () => void; onChanged: () => void }) {
  const toast = useToast();
  const [detail, setDetail] = useState<ImageRecord | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [remoteUrl, setRemoteUrl] = useState('');
  const [credit, setCredit] = useState('');
  const [altText, setAltText] = useState('');
  const [uploadCredit, setUploadCredit] = useState('');
  const [uploadSource, setUploadSource] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api<ImageRecord>(`/api/admin/news/${newsId}`);
      setDetail(data);
      setCredit(data.image_credit || data.publisher || '');
      setAltText(data.image_alt_text || data.title || '');
      setRemoteUrl(data.image_url || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load story');
    } finally {
      setLoading(false);
    }
  }, [newsId]);

  useEffect(() => { loadDetail(); }, [loadDetail]);

  useEffect(() => {
    let objectUrl = '';
    let cancelled = false;
    if (detail?.has_stored_image) {
      apiBlobUrl(`/api/admin/news/${newsId}/image?t=${Date.now()}`)
        .then((url) => {
          if (cancelled) { URL.revokeObjectURL(url); return; }
          objectUrl = url;
          setPreviewUrl(url);
        })
        .catch(() => { if (!cancelled) setPreviewUrl(''); });
    } else {
      setPreviewUrl('');
    }
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [detail?.has_stored_image, detail?.stored_image?.sha256, newsId]);

  const fetchImage = async () => {
    setBusy('fetch');
    setError('');
    try {
      await api(`/api/admin/news/${newsId}/image/fetch`, {
        method: 'POST',
        body: {
          ...(remoteUrl.trim() ? { image_url: remoteUrl.trim() } : {}),
          ...(credit.trim() ? { credit: credit.trim() } : {}),
          ...(altText.trim() ? { alt_text: altText.trim() } : {}),
        },
      });
      toast.notify('Publisher image fetched, validated and stored.');
      await loadDetail();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not fetch image');
    } finally {
      setBusy('');
    }
  };

  const uploadImage = async () => {
    if (!file) { setError('Choose an image file first.'); return; }
    setBusy('upload');
    setError('');
    try {
      const form = new FormData();
      form.append('file', file);
      if (uploadCredit.trim()) form.append('credit', uploadCredit.trim());
      if (uploadSource.trim()) form.append('source_url', uploadSource.trim());
      if (altText.trim()) form.append('alt_text', altText.trim());
      await api(`/api/admin/news/${newsId}/image/upload`, { method: 'POST', body: form });
      toast.notify('Image uploaded and stored.');
      setFile(null);
      if (fileRef.current) fileRef.current.value = '';
      await loadDetail();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload image');
    } finally {
      setBusy('');
    }
  };

  const removeImage = async () => {
    setBusy('remove');
    setError('');
    try {
      await api(`/api/admin/news/${newsId}/image`, { method: 'DELETE' });
      toast.notify('Stored image removed.');
      setConfirmRemove(false);
      await loadDetail();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove image');
    } finally {
      setBusy('');
    }
  };

  const stored = detail?.stored_image;

  return (
    <>
      <Modal
        title="Publisher image"
        subtitle={detail ? detail.title : 'Manage the validated image stored for this story'}
        onClose={busy ? () => undefined : onClose}
        footer={<button className="btn" onClick={onClose} disabled={Boolean(busy)}>Close</button>}
      >
        {error && <ErrorAlert message={error} />}
        {loading ? (
          <div className="loading"><span className="spinner" /> Loading story image…</div>
        ) : (
          <div className="image-manager">
            <div>
              <div className="image-preview">
                {previewUrl ? (
                  <img src={previewUrl} alt={detail?.image_alt_text || detail?.title || 'Stored publisher image'} />
                ) : (
                  <div className="none">
                    <ImageIcon />
                    <div><strong>No stored image</strong></div>
                    <div>Status: {detail?.image_status || 'missing'}</div>
                    <div style={{ marginTop: 4 }}>Only validated images stored on the server are shown publicly.</div>
                  </div>
                )}
              </div>
              <dl className="kv" style={{ marginTop: 14, gridTemplateColumns: '92px 1fr' }}>
                <dt>Status</dt><dd>{detail?.has_stored_image ? 'Stored' : (detail?.image_status || 'missing')}</dd>
                {stored && (
                  <>
                    <dt>Dimensions</dt><dd>{stored.width || '?'} × {stored.height || '?'} px</dd>
                    <dt>File size</dt><dd>{Math.round(stored.byte_size / 1024)} KB · {stored.content_type}</dd>
                    <dt>Fetched</dt><dd>{formatDate(stored.fetched_at, true)}</dd>
                    <dt>Source</dt>
                    <dd>
                      {stored.source_url && /^https?:\/\//i.test(stored.source_url)
                        ? <a href={stored.source_url} target="_blank" rel="noreferrer noopener" style={{ color: 'var(--accent)' }}>Publisher page</a>
                        : (stored.source_url || '—')}
                    </dd>
                    <dt>SHA-256</dt><dd className="mono" style={{ fontSize: 10, wordBreak: 'break-all' }}>{stored.sha256}</dd>
                  </>
                )}
                {detail?.image_credit && (<><dt>Credit</dt><dd>{detail.image_credit}</dd></>)}
                {detail?.image_source && (<><dt>Publisher</dt><dd>{detail.image_source}</dd></>)}
              </dl>
              {detail?.source_url && (
                <a className="btn btn-sm" href={detail.source_url} target="_blank" rel="noreferrer noopener" style={{ marginTop: 12 }}>
                  <Link2 /> Open source article
                </a>
              )}
            </div>

            <div className="image-actions">
              <h4>Fetch from publisher page</h4>
              <p>
                Leave the URL blank to read the article page and use its declared lead image.
                Images are downloaded, validated and stored locally — never hotlinked.
              </p>
              <div className="field">
                <label htmlFor="fetch-image-url">Image URL (optional)</label>
                <input
                  id="fetch-image-url"
                  type="url"
                  value={remoteUrl}
                  placeholder="https://publisher.example/photo.jpg (blank = detect from article)"
                  onChange={(e) => setRemoteUrl(e.target.value)}
                />
              </div>
              <div className="form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                <div className="field">
                  <label htmlFor="fetch-credit">Credit (optional)</label>
                  <input id="fetch-credit" value={credit} placeholder="e.g. Photo: Publisher" onChange={(e) => setCredit(e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="fetch-alt">Alt text</label>
                  <input id="fetch-alt" value={altText} onChange={(e) => setAltText(e.target.value)} />
                </div>
              </div>
              <div className="row">
                <button className="btn btn-dark" onClick={fetchImage} disabled={Boolean(busy)}>
                  {busy === 'fetch' ? <span className="spinner" /> : <RefreshCw />} Fetch &amp; store image
                </button>
                {detail?.has_stored_image && (
                  <button className="btn btn-danger" onClick={() => setConfirmRemove(true)} disabled={Boolean(busy)}>
                    <Trash2 /> Remove image
                  </button>
                )}
              </div>

              <div className="divider-or" style={{ margin: '6px 0' }}>or upload a licensed image</div>

              <div className="field">
                <label htmlFor="upload-file">Image file (JPEG, PNG, WEBP, GIF or AVIF; max 5 MB)</label>
                <input
                  id="upload-file"
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </div>
              <div className="form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                <div className="field">
                  <label htmlFor="upload-credit">Credit / rights holder</label>
                  <input id="upload-credit" value={uploadCredit} placeholder="e.g. Photo: Tripura Index" onChange={(e) => setUploadCredit(e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="upload-source">Source URL</label>
                  <input id="upload-source" type="url" value={uploadSource} placeholder="https://…" onChange={(e) => setUploadSource(e.target.value)} />
                </div>
              </div>
              <div className="row">
                <button className="btn" onClick={uploadImage} disabled={Boolean(busy) || !file}>
                  {busy === 'upload' ? <span className="spinner" /> : <Upload />} Upload &amp; store
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
      {confirmRemove && (
        <ConfirmDialog
          title="Remove stored image?"
          message="The stored image bytes will be deleted and the story will fall back to its illustrative or text treatment until a new image is fetched or uploaded."
          confirmLabel="Remove image"
          busy={busy === 'remove'}
          onClose={() => setConfirmRemove(false)}
          onConfirm={removeImage}
        />
      )}
    </>
  );
}

export function NewsPage({ meta, onMetaRefresh }: { meta: AdminMeta | null; onMetaRefresh?: () => void }) {
  const [imageTarget, setImageTarget] = useState<{ id: string; reload: () => void } | null>(null);

  const config: ResourceConfig = {
    key: 'news',
    title: 'News stories',
    singular: 'Story',
    description: 'Review, edit, publish and attribute every collected or manual news story. Stored publisher images can be managed per story.',
    endpoint: '/api/admin/news',
    searchPlaceholder: 'Search title, publisher, slug…',
    emptyText: 'Create a manual story or run collection from Sources.',
    filters: [
      { name: 'status', label: 'statuses', optionsKey: 'news_statuses' },
      { name: 'section', label: 'sections', optionsKey: 'news_sections' },
      { name: 'category', label: 'categories', optionsKey: 'news_categories' },
      { name: 'district', label: 'districts', optionsKey: 'districts' },
      {
        name: 'has_image', label: 'image', options: [
          { value: '1', label: 'Has stored image' },
          { value: '0', label: 'Missing image' },
        ],
      },
    ],
    columns: [
      {
        key: 'title', label: 'Story', width: 280,
        render: (row) => (
          <div className="cell-main" style={{ width: 280 }}>
            <span className="title-link" title={row.title}>{row.title}</span>
            {row.publisher && <div className="cell-sub" title={row.publisher}>{row.publisher}</div>}
          </div>
        ),
      },
      { key: 'status', label: 'Status', type: 'badge', width: 90 },
      {
        key: 'section', label: 'Section / category', width: 150,
        render: (row) => (
          <div>
            <Badge value={row.section || '—'} />
            {row.category && <div className="cell-sub" style={{ marginTop: 3 }}>{row.category}</div>}
          </div>
        ),
      },
      {
        key: 'published_at', label: 'Published', width: 98,
        render: (row) => <span className="mono" style={{ whiteSpace: 'nowrap' }}>{formatDate(row.published_at)}</span>,
      },
      {
        key: 'image_status', label: 'Image', width: 88,
        render: (row) => <span className={`badge ${row.has_stored_image ? 'green' : row.image_status === 'failed' ? 'red' : 'neutral'}`}>{row.has_stored_image ? 'stored' : (row.image_status || 'missing')}</span>,
      },
      { key: 'source_url', label: 'Source', type: 'link', width: 95 },
    ],
    fields: [
      { name: 'title', label: 'Headline', type: 'text', required: true, full: true, section: 'Story' },
      { name: 'slug', label: 'Slug', type: 'text', help: 'Leave blank to generate from the headline.' },
      { name: 'status', label: 'Status', type: 'select', optionsKey: 'news_statuses', defaultValue: 'pending' },
      { name: 'section', label: 'Section', type: 'select', optionsKey: 'news_sections' },
      { name: 'category', label: 'Category', type: 'select', optionsKey: 'news_categories' },
      { name: 'district_slug', label: 'District', type: 'select', optionsKey: 'districts' },
      { name: 'published_at', label: 'Published at', type: 'datetime' },
      { name: 'is_top', label: 'Feature as top story', type: 'checkbox', help: 'Top stories feed the lead carousel and ranked homepage picks.' },
      { name: 'language', label: 'Language', type: 'select', optionsKey: 'languages', defaultValue: 'en' },
      { name: 'confidence', label: 'Confidence (0–1)', type: 'number', defaultValue: 0.9 },
      { name: 'translation_status', label: 'Translation status', type: 'select', optionsKey: 'translation_statuses' },
      { name: 'summary', label: 'Summary (English)', type: 'textarea', full: true, section: 'Copy' },
      { name: 'title_bn', label: 'Headline (Bangla)', type: 'text', full: true },
      { name: 'summary_bn', label: 'Summary (Bangla)', type: 'textarea', full: true },
      { name: 'body_excerpt', label: 'Body excerpt', type: 'textarea', full: true },
      { name: 'source_url', label: 'Source URL', type: 'url', required: true, full: true, section: 'Source & attribution' },
      { name: 'canonical_url', label: 'Canonical URL', type: 'url', full: true },
      { name: 'publisher', label: 'Publisher', type: 'text' },
      { name: 'publisher_section', label: 'Publisher section label', type: 'text' },
      { name: 'source_id', label: 'Registered source', type: 'select', optionsKey: 'sources' },
      { name: 'organizations', label: 'Organizations', type: 'text', help: 'Comma-separated list.', placeholder: 'e.g. Government of Tripura, TPSC' },
      { name: 'image_url', label: 'Declared image URL', type: 'url', full: true, section: 'Image metadata' },
      { name: 'image_credit', label: 'Image credit', type: 'text' },
      { name: 'image_source', label: 'Image source', type: 'text' },
      { name: 'image_alt_text', label: 'Image alt text', type: 'text', full: true },
    ],
    rowActions: (row, ctx) => (
      <button className="btn btn-sm" onClick={() => setImageTarget({ id: row.id, reload: ctx.reload })} title="Manage publisher image">
        <ImageIcon /> Image
      </button>
    ),
  };

  return (
    <>
      <ResourcePage config={config} meta={meta} onMetaRefresh={onMetaRefresh} />
      {imageTarget && (
        <ImageManager
          newsId={imageTarget.id}
          onClose={() => setImageTarget(null)}
          onChanged={imageTarget.reload}
        />
      )}
    </>
  );
}
