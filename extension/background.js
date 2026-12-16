importScripts('core.js');

// The server's CDN cache absorbs load; this per-browser cache keeps scrolling cheap.
const cache = new Map();
const TTL = { '/api/traders': 3600e3, '/api/calls': 120e3 };

async function get(path) {
  const hit = cache.get(path);
  const ttl = TTL[path] || 300e3;
  if (hit && Date.now() - hit.t < ttl) return hit.v;
  if (hit?.p) return hit.p;
  const p = fetch(StampCore.API + path)
    .then(async (r) => (r.ok ? r.json() : { error: r.status }))
    .catch((e) => ({ error: String(e) }));
  cache.set(path, { ...hit, p });
  const v = await p;
  // A 404 is an answer and is cached; a 5xx or a network failure is retried on the next request.
  if (!v.error || v.error === 404) cache.set(path, { t: Date.now(), v });
  else if (hit?.v) cache.set(path, { t: hit.t, v: hit.v });
  else cache.delete(path);
  return v.error && v.error !== 404 && hit?.v ? hit.v : v;
}

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg?.type === 'get' && typeof msg.path === 'string' && msg.path.startsWith('/api/')) {
    get(msg.path).then(reply);
    return true;
  }
});
