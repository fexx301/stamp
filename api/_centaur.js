// The only code that talks to Centaur. The key stays on the server.
const BASE = process.env.CENTAUR_API_BASE || 'https://api.centaur.io/v2';

export async function centaur(path, params = {}) {
  const key = process.env.CENTAUR_API_KEY;
  if (!key) throw Object.assign(new Error('CENTAUR_API_KEY is not set'), { status: 500 });
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue;
    qs.set(k, Array.isArray(v) ? v.join(',') : String(v));
  }
  const res = await fetch(`${BASE}${path}?${qs}`, {
    headers: { 'x-api-key': key, accept: 'application/json' },
    signal: AbortSignal.timeout(15000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.success === false) {
    const code = body?.error?.code || res.status;
    console.log('centaur error', path, code, body?.requestId);
    throw Object.assign(new Error(`Centaur ${path}: ${code}`), { status: res.status === 429 ? 429 : 502, code });
  }
  return body.data;
}

// Follow cursors up to `pages` pages; `complete` says whether Centaur had more.
export async function centaurAll(path, params, pages = 3) {
  const out = [];
  let cursor;
  for (let i = 0; i < pages; i++) {
    const d = await centaur(path, { ...params, cursor });
    out.push(...d.results);
    if (!d.meta?.hasMore) return { results: out, complete: true };
    cursor = d.meta.nextCursor;
  }
  return { results: out, complete: false };
}

export function send(res, status, body, maxAge = 300) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  // The CDN cache bounds Centaur load by unique URLs, not by users.
  // 404s are cached too: every $GM or $WAGMI on X would otherwise reach Centaur once per browser.
  const cache = status === 200 ? `public, s-maxage=${maxAge}, stale-while-revalidate=86400` : status === 404 ? 'public, s-maxage=600' : 'no-store';
  res.setHeader('Cache-Control', cache);
  res.status(status).json(body);
}

export function fail(res, err) {
  send(res, err.status || 500, { error: err.code || err.message });
}

export const pct = (n) => (n === null || n === undefined ? null : Math.round(n * 10) / 10);
