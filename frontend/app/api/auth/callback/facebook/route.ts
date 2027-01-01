import { NextRequest, NextResponse } from 'next/server';

// Optional proxy so Facebook can redirect to the frontend callback route.
// The backend receives its own browser-binding cookie at /api/auth/facebook/callback.
export const dynamic = 'force-dynamic';
export function GET(request: NextRequest) {
  const base = (process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:8000' : '')).replace(/\/+$/, '');
  const target = new URL(base + '/api/auth/facebook/callback', request.url);
  for (const key of ['code', 'state', 'error']) {
    const value = request.nextUrl.searchParams.get(key);
    if (value) target.searchParams.set(key, value);
  }
  const response = NextResponse.redirect(target, 303);
  response.headers.set('Cache-Control', 'no-store');
  response.headers.set('Referrer-Policy', 'no-referrer');
  return response;
}
