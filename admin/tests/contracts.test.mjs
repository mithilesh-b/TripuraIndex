import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { test } from 'node:test';

const root = fileURLToPath(new URL('..', import.meta.url));
const repo = path.resolve(root, '..');

function walk(dir, ext) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, ext));
    else if (entry.name.endsWith(ext)) out.push(full);
  }
  return out;
}

const sourceFiles = walk(path.join(root, 'src'), '');
const sourceText = sourceFiles.map((file) => readFileSync(file, 'utf8')).join('\n');

function normaliseRoute(raw) {
  return raw
    .split('?')[0]
    .replace(/\$\{[^}]*\}/g, '{}')
    .replace(/\{[^}]*\}/g, '{}')
    .replace(/\/+$/, '');
}

function backendRoutes() {
  const files = [
    ...walk(path.join(repo, 'backend/app/routes'), '.py'),
    path.join(repo, 'backend/app/ingestion/api.py'),
  ];
  const routes = new Set();
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    const prefix = text.match(/APIRouter\(prefix="([^"]+)"/)?.[1] || '';
    for (const match of text.matchAll(/@router\.(?:get|post|patch|delete|put)\(\s*["']([^"']+)["']/g)) {
      routes.add(normaliseRoute(prefix + match[1]));
    }
  }
  return routes;
}

test('every API path used by the admin app exists on the backend', () => {
  const routes = backendRoutes();
  const used = new Set();
  for (const match of sourceText.matchAll(/["'`](\/api\/[^"'`]+)["'`]/g)) {
    let value = match[1];
    if (value.includes('${')) {
      // Only the URL portion before a query string is a route.
      value = value.split('?')[0];
      // `${base}` prefixes are not concrete routes; skip them.
      if (!value.startsWith('/api/')) continue;
    }
    const route = normaliseRoute(value);
    if (route === '/api') continue;
    used.add(route);
  }
  const missing = [...used].filter((route) => !routes.has(route)).sort();
  assert.deepEqual(missing, [], `Admin references routes that are not registered: ${missing.join(', ')}`);
});

test('admin session is cookie-based and never stores tokens in browser storage or URLs', () => {
  assert.match(sourceText, /credentials:\s*'include'/);
  assert.doesNotMatch(sourceText, /localStorage|sessionStorage/);
  assert.doesNotMatch(sourceText, /[?&](token|access_token|jwt)=/);
});

test('admin sign-in supports email/password and remains gated on the admin role', () => {
  assert.match(sourceText, /\/api\/auth\/admin\/login/);
  assert.match(sourceText, /type="password"/);
  assert.match(sourceText, /autoComplete="current-password"/);
  assert.match(sourceText, /role === 'admin'/);
  assert.doesNotMatch(sourceText, /Continue with Google|\/api\/auth\/google\/login\?next=/);
});

test('every sidebar section renders a page', () => {
  const app = readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
  const navBlock = app.slice(app.indexOf('const NAV: NavGroup[] = ['), app.indexOf('const ALL_ITEMS'));
  const keys = [...navBlock.matchAll(/key:\s*'([a-z-]+)'/g)].map((match) => match[1]);
  assert.ok(keys.length >= 15, 'expected the full admin navigation');
  for (const key of keys) {
    assert.match(app, new RegExp(`tab === '${key}'`), `missing page render for tab ${key}`);
  }
});

test('resource configs point at admin CRUD endpoints', () => {
  const config = readFileSync(path.join(root, 'src/config.tsx'), 'utf8');
  const endpoints = [...config.matchAll(/endpoint:\s*'([^']+)'/g)].map((match) => match[1]);
  assert.ok(endpoints.length >= 10);
  for (const endpoint of endpoints) {
    assert.match(endpoint, /^\/api\/admin\//);
  }
  assert.match(config, /key: 'users'[\s\S]*?canCreate:\s*false/);
  assert.match(config, /key: 'logs'[\s\S]*?canDelete:\s*false/);
});
