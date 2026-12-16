// Pure helpers shared by the background worker and the content script.
(function (g) {
  const API = 'https://stamp-calls.vercel.app';
  const signed = (n) => (n === null || n === undefined ? 'n/a' : `${n > 0 ? '+' : ''}${n}%`);
  const tone = (n) => (n > 0 ? 'up' : n < 0 ? 'down' : 'flat');
  const price = (n) => (n === null || n === undefined ? '?' : n >= 1000 ? Math.round(n).toLocaleString('en-US') : n >= 1 ? +n.toFixed(2) + '' : +n.toPrecision(3) + '');

  const statusId = (href) => (String(href || '').match(/\/status\/(\d+)/) || [])[1] || null;
  // X's own top-level routes look like profile links; never take one for a handle.
  const RESERVED = new Set(['home', 'explore', 'search', 'notifications', 'messages', 'chat', 'i', 'grok', 'settings', 'compose', 'jobs', 'communities', 'premium', 'tos', 'privacy', 'login', 'signup', 'logout']);
  const handleOf = (href) => {
    const h = (String(href || '').match(/^\/(\w{1,15})$/) || [])[1]?.toLowerCase();
    return h && !RESERVED.has(h) ? h : null;
  };
  // The post's own permalink names its author, even on a repost where the reposter's link comes first.
  const authorOf = (href) => {
    const h = (String(href || '').match(/^\/(\w{1,15})\/status\/\d+/) || [])[1]?.toLowerCase();
    return h && !RESERVED.has(h) ? h : null;
  };

  // Structured so the stamp can style each part; `text` is the same thing as one line.
  function callLine(e) {
    const verb = { increase: 'Added', decrease: 'Trimmed', close: 'Closed' }[e.type] || null;
    const base = { verb, side: (e.direction || '').toUpperCase(), symbol: e.symbol || '?', at: price(e.price), pnl: null, status: null, tone: 'flat' };
    if (e.type !== 'close' && e.state === 'open') Object.assign(base, { pnl: signed(e.sincePost), status: 'since post · still in', tone: tone(e.sincePost) });
    else if (e.type !== 'close' && e.state === 'exited') Object.assign(base, { status: 'exited since', tone: 'warn' });
    else if (e.type === 'close') base.status = 'closed in this post';
    const text = [verb && verb.toLowerCase() + ' ·', `${base.side} ${base.symbol} @ ${base.at}`, base.pnl && `→ ${base.pnl}`, base.status && `· ${base.status}`].filter(Boolean).join(' ');
    return { ...base, text };
  }

  function traderLine(d) {
    const r = d.record;
    const win = r.winRate === null ? 'win rate n/a' : `${r.winRate}% win`;
    const open = d.open.length;
    return { text: `30D: ${win} · avg ${signed(r.avgReturn)} · ${r.scored ?? 0} scored calls · ${open} open`, tone: tone(r.avgReturn) };
  }

  function tickerLine(d) {
    if (d.longPct === null) return { text: `$${d.asset.symbol}: no open calls from tracked traders`, tone: 'flat' };
    const lead = d.longPct >= 50 ? `${d.longPct}% long` : `${Math.round((100 - d.longPct) * 10) / 10}% short`;
    return { text: `$${d.asset.symbol}: ${lead} · ${d.traders} traders · longs ${signed(d.long.avgReturn)}, shorts ${signed(d.short.avgReturn)}`, tone: 'flat' };
  }

  const api = { API, signed, tone, price, statusId, handleOf, authorOf, callLine, traderLine, tickerLine };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else g.StampCore = api;
})(typeof self !== 'undefined' ? self : this);
