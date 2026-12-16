import { send } from './_centaur.js';
import { handleCard, tickerCard } from './_data.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const signed = (n) => (n === null || n === undefined ? 'n/a' : `${n > 0 ? '+' : ''}${n}%`);
const tone = (n) => (n > 0 ? 'up' : n < 0 ? 'down' : '');

function traderBody(d) {
  const r = d.record;
  const rows = d.open.map((p) => `<tr><td>${esc(p.direction.toUpperCase())} ${esc(p.symbol)}</td><td>${esc(p.openAt.slice(0, 10))}</td><td>${esc(p.openPrice)}</td><td class="${tone(p.currentReturn)}">${signed(p.currentReturn)}</td></tr>`).join('');
  return `<h1>${esc(d.trader.name)} <span>@${esc(d.trader.handle)}</span></h1>
<div class="stats"><div><b>${r.winRate ?? 'n/a'}${r.winRate === null ? '' : '%'}</b>30D win rate</div><div><b class="${tone(r.avgReturn)}">${signed(r.avgReturn)}</b>30D avg return</div><div><b>${r.scored ?? 'n/a'}</b>scored calls</div></div>
<h2>${d.open.length} open call${d.open.length === 1 ? '' : 's'}, live P&amp;L</h2>
<table><tr><th>Call</th><th>Opened</th><th>Entry</th><th>Now</th></tr>${rows || '<tr><td colspan="4">No open calls</td></tr>'}</table>
${d.openComplete ? '' : '<p class="note">Showing the first 400 open calls.</p>'}
<p><a href="https://x.com/${esc(d.trader.handle)}">@${esc(d.trader.handle)} on X</a></p>`;
}

function tickerBody(d) {
  return `<h1>$${esc(d.asset.symbol)} <span>${esc(d.asset.name)}</span></h1>
<div class="stats"><div><b class="up">${d.long.count}</b>long · avg <span class="${tone(d.long.avgReturn)}">${signed(d.long.avgReturn)}</span></div><div><b class="down">${d.short.count}</b>short · avg <span class="${tone(d.short.avgReturn)}">${signed(d.short.avgReturn)}</span></div><div><b>${d.traders}</b>tracked traders in it</div></div>
<div class="bar"><i style="width:${d.longPct ?? 0}%"></i></div><p>${d.longPct ?? 0}% of open calls are long.</p>`;
}

export default async function handler(req, res) {
  const u = req.query.u && String(req.query.u);
  const t = req.query.t && String(req.query.t);
  let d = null;
  try {
    if (u && /^@?\w{1,15}$/.test(u)) d = await handleCard(u);
    else if (t && /^\$?[A-Za-z0-9.]{1,12}$/.test(t)) d = await tickerCard(t);
  } catch (e) {
    return send(res, 502, { error: e.code || e.message });
  }
  if (!d) return send(res, 404, { error: 'not tracked by Centaur' });
  const host = `https://${req.headers['x-forwarded-host'] || req.headers.host}`;
  // The hour in the image URL makes X fetch a fresh card at least hourly.
  const card = `${host}/api/card?${u ? `u=${encodeURIComponent(u)}` : `t=${encodeURIComponent(t)}`}&h=${new Date().toISOString().slice(0, 13)}`;
  const title = d.kind === 'trader' ? `${d.trader.name} (@${d.trader.handle}): calls marked to market` : `$${d.asset.symbol}: where tracked traders stand`;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  res.status(200).send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · Stamp</title>
<meta property="og:title" content="${esc(title)}"><meta property="og:image" content="${esc(card)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:image" content="${esc(card)}">
<link rel="stylesheet" href="/style.css"></head><body><main>
<a class="brand" href="/">Stamp</a>
${d.kind === 'trader' ? traderBody(d) : tickerBody(d)}
<img class="card" src="${esc(card)}" alt="Share card">
<p class="note">Live data from the Centaur API, refreshed every 5 minutes. P&amp;L is the price move since each call, not realised profit. Not financial advice.</p>
</main></body></html>`);
}
