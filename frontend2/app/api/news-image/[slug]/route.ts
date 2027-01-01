import { NextRequest } from 'next/server';

const API = (process.env.BACKEND_URL || process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:8000' : '')).replace(/\/+$/, '');

export async function GET(request: NextRequest, props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const headers: Record<string, string> = {};
  const ifNoneMatch = request.headers.get('if-none-match');
  if (ifNoneMatch) headers['If-None-Match'] = ifNoneMatch;
  let upstream: Response;
  try {
    upstream = await fetch(`${API}/api/news/${encodeURIComponent(params.slug)}/image`, {
      headers,
      cache: 'no-store',
      signal: request.signal,
    });
  } catch {
    return new Response(null, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
  const responseHeaders = new Headers();
  const contentType = upstream.headers.get('content-type');
  if (contentType) responseHeaders.set('Content-Type', contentType);
  const etag = upstream.headers.get('etag');
  if (etag) responseHeaders.set('ETag', etag);
  responseHeaders.set('Cache-Control', upstream.ok || upstream.status === 304
    ? 'public, max-age=86400, stale-while-revalidate=604800'
    : 'no-store');
  responseHeaders.set('X-Content-Type-Options', 'nosniff');
  if (upstream.status === 304) {
    await upstream.body?.cancel();
    return new Response(null, { status: 304, headers: responseHeaders });
  }
  if (!upstream.ok) {
    await upstream.body?.cancel();
    return new Response(null, { status: upstream.status === 404 ? 404 : 502, headers: responseHeaders });
  }
  return new Response(upstream.body, { status: 200, headers: responseHeaders });
}
