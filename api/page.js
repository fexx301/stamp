import { handleCard, tickerCard } from './_data.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const signed = (n) => (n === null || n === undefined ? 'n/a' : `${n > 0 ? '+' : ''}${n}%`);
const price = (n) => (n === null || n === undefined ? '?' : n >= 1000 ? Math.round(n).toLocaleString('en-US') : n >= 1 ? String(+n.toFixed(2)) : String(+n.toPrecision(3)));
const tone = (n) => (n > 0 ? 'up' : n < 0 ? 'down' : '');

// The picture with the initial behind it, so a broken image still shows something.
const pic = (src, name) => `<span class="pic">${esc(String(name || '?').trim()[0]?.toUpperCase())}${src ? `<img src="${esc(src)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</span>`;

function traderBody(d) {
  const r = d.record;
  const rows = d.open.map((p) => `<tr><td><span class="side is-${p.direction === 'short' ? 'short' : 'long'}">${esc(p.direction.toUpperCase())}</span> <a href="/t/${encodeURIComponent(p.symbol)}">${esc(p.symbol)}</a></td><td>${esc(p.openAt.slice(0, 10))}</td><td>${price(p.openPrice)}</td><td class="${tone(p.currentReturn)}">${signed(p.currentReturn)}</td></tr>`).join('');
  return `<div class="who">${pic(d.trader.avatarUrl, d.trader.name)}<h1>${esc(d.trader.name)} <span>@${esc(d.trader.handle)}</span></h1></div>
<div class="stats"><div><b>${r.winRate ?? 'n/a'}${r.winRate === null ? '' : '%'}</b>30D win rate</div><div><b class="${tone(r.avgReturn)}">${signed(r.avgReturn)}</b>30D avg return</div><div><b>${r.scored ?? 'n/a'}</b>scored calls</div></div>
<h2 class="sub">${d.open.length} open call${d.open.length === 1 ? '' : 's'}, live P&amp;L</h2>
<table><tr><th>Call</th><th>Opened</th><th>Entry</th><th>Now</th></tr>${rows || '<tr><td colspan="4">No open calls</td></tr>'}</table>
${d.openComplete ? '' : '<p class="note">Showing the first 400 open calls.</p>'}
`;
}

function tickerBody(d) {
  return `<div class="who">${pic(d.asset.logoUrl, d.asset.symbol)}<h1>$${esc(d.asset.symbol)} <span>${esc(d.asset.name)}</span></h1></div>
<div class="stats"><div><b class="up">${d.long.count}</b>long · avg <span class="${tone(d.long.avgReturn)}">${signed(d.long.avgReturn)}</span></div><div><b class="down">${d.short.count}</b>short · avg <span class="${tone(d.short.avgReturn)}">${signed(d.short.avgReturn)}</span></div><div><b>${d.traders}</b>tracked traders in it</div></div>
${d.longPct === null ? '<p>No tracked trader has an open call on it right now.</p>' : `<div class="bar"><i style="width:${d.longPct}%"></i></div><p>${d.longPct}% of open calls are long.</p>`}`;
}

function missing(res, status, title, why, u, t) {
  const q = String(u || t || '').replace(/^[@$]/, '');
  // A bare word could be either, so offer the other reading.
  const other = u ? `<a class="btn-ghost" href="/t/${encodeURIComponent(q)}">Try $${esc(q.toUpperCase())}</a>` : `<a class="btn-ghost" href="/u/${encodeURIComponent(q)}">Try @${esc(q)}</a>`;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', status === 404 ? 'public, s-maxage=600' : 'no-store');
  res.status(status).send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · Stamp</title><link rel="icon" href="/favicon.png"><link rel="stylesheet" href="/style.css"></head><body><main class="share">
<a class="logo" href="/"><img class="mark" src="/mark.svg" alt="">Stamp</a>
<h1>${esc(title)}</h1><p class="note">${esc(why)}</p>
<div class="share-actions">${/^\w{1,15}$/.test(q) ? other : ''}<a class="btn-ghost" href="/#tape">See the live tape</a></div>
</main></body></html>`);
}

export default async function handler(req, res) {
  const u = req.query.u && String(req.query.u);
  const t = req.query.t && String(req.query.t);
  let d = null;
  try {
    if (u && /^@?\w{1,15}$/.test(u)) d = await handleCard(u);
    else if (t && /^\$?[A-Za-z0-9.]{1,12}$/.test(t)) d = await tickerCard(t);
  } catch (e) {
    return missing(res, 502, 'Centaur did not answer', 'The data source is busy or down. Try again in a minute.', u, t);
  }
  if (!d) return missing(res, 404, u ? `@${u.replace(/^@/, '')} isn't tracked` : `$${String(t || '').replace(/^\$/, '').toUpperCase()} isn't a Centaur asset`, 'Stamp only shows traders and assets that Centaur tracks.', u, t);
  // The hour in the image URL makes X fetch a fresh card at least hourly.
  const path = `/api/card?${u ? `u=${encodeURIComponent(u)}` : `t=${encodeURIComponent(t)}`}&h=${new Date().toISOString().slice(0, 13)}`;
  const proto = req.headers['x-forwarded-proto'] || (String(req.headers.host).startsWith('localhost') ? 'http' : 'https');
  const card = `${proto}://${req.headers['x-forwarded-host'] || req.headers.host}${path}`; // crawlers need an absolute URL
  const title = d.kind === 'trader' ? `${d.trader.name} (@${d.trader.handle}): calls marked to market` : `$${d.asset.symbol}: where tracked traders stand`;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=86400');
  res.status(200).send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · Stamp</title>
<meta property="og:title" content="${esc(title)}"><meta property="og:image" content="${esc(card)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:image" content="${esc(card)}">
<link rel="icon" href="/favicon.png"><link rel="stylesheet" href="/style.css"></head><body><main class="share">
<a class="logo" href="/"><img class="mark" src="/mark.svg" alt="">Stamp</a>
${d.kind === 'trader' ? traderBody(d) : tickerBody(d)}
<div class="share-actions"><button class="btn-ghost" onclick="navigator.clipboard.writeText(location.href);this.textContent='Link copied'">Copy receipt link</button>${d.kind === 'trader' ? `<a class="btn-ghost" href="https://x.com/${esc(d.trader.handle)}">@${esc(d.trader.handle)} on X ↗</a>` : ''}<a class="btn-ghost" href="/#install">Get Stamp for Chrome</a></div>
<img class="card" src="${esc(path)}" alt="Share card" width="1200" height="630">
<p class="note">Live data from the Centaur API, refreshed every 5 minutes. P&amp;L is the price move since each call, not realised profit. Not financial advice.</p>
</main></body></html>`);
}
