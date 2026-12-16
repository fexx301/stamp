(() => {
  const C = self.StampCore;
  const get = (path) => new Promise((ok) => chrome.runtime.sendMessage({ type: 'get', path }, (r) => ok(chrome.runtime.lastError ? { error: 'offline' } : r)));
  const h = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };

  let tracked = {};
  let calls = {};
  async function refresh() {
    const [t, c] = await Promise.all([get('/api/traders'), get('/api/calls')]);
    if (t?.handles) tracked = t.handles;
    if (c?.calls) calls = c.calls;
  }

  // X's own background colour tells us which of its three themes is on.
  function theme() {
    const m = getComputedStyle(document.body).backgroundColor.match(/\d+/g) || [255, 255, 255];
    const lum = (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]) / 255;
    document.documentElement.dataset.stampTheme = lum > 0.5 ? 'light' : 'dark';
  }

  function link(cls, href, label) {
    const a = h('a', cls);
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener';
    if (label) a.setAttribute('aria-label', label);
    return a;
  }

  function callRow(handle, call) {
    const e = call.events.find((x) => x.type !== 'close') || call.events[0];
    const p = C.callLine(e);
    const row = link('stamp-call', `${C.API}/u/${handle}`, `Stamp: ${p.text}`);
    row.dataset.tone = p.tone;
    row.append(h('span', 'stamp-seal'));
    if (p.verb) row.append(h('span', 'stamp-verb', p.verb));
    row.append(h('span', `stamp-side is-${p.side.toLowerCase()}`, p.side), h('span', 'stamp-sym', p.symbol), h('span', 'stamp-at', `@ ${p.at}`));
    if (p.pnl) row.append(h('span', 'stamp-pnl', p.pnl));
    if (p.tone === 'warn') row.append(h('span', 'stamp-flag', 'Exited'));
    if (p.status && p.tone !== 'warn') row.append(h('span', 'stamp-meta', p.status));
    const more = call.events.length - 1;
    if (more > 0) row.append(h('span', 'stamp-more', `+${more} call${more > 1 ? 's' : ''}`));
    row.append(h('span', 'stamp-brand', 'Centaur'));
    return row;
  }

  function meter(pct, cls) {
    const m = h('span', `stamp-meter ${cls || ''}`);
    const fill = h('i');
    fill.style.width = `${Math.max(0, Math.min(100, pct ?? 0))}%`;
    m.append(fill);
    return m;
  }

  function traderChip(handle, d) {
    const r = d.record;
    const a = link('stamp-chip', `${C.API}/u/${handle}`, `Stamp record for @${handle}: ${C.traderLine(d).text}`);
    a.append(h('span', 'stamp-tag', '30D'), h('b', null, r.winRate === null ? 'n/a' : `${Math.round(r.winRate)}%`), h('span', null, 'win'));
    a.append(h('i', 'stamp-sep'), h('b', `is-${C.tone(r.avgReturn)}`, C.signed(r.avgReturn === null ? null : Math.round(r.avgReturn * 10) / 10)), h('span', null, 'avg'));
    a.append(h('i', 'stamp-sep'), h('b', null, String(d.open.length)), h('span', null, 'open'));
    return a;
  }

  function tickerChip(d) {
    const a = link('stamp-chip', `${C.API}/t/${d.asset.symbol}`, `Stamp: ${C.tickerLine(d).text}`);
    const longLead = (d.longPct ?? 0) >= 50;
    a.append(h('b', null, `$${d.asset.symbol}`), meter(d.longPct, 'is-split'));
    a.append(h('b', longLead ? 'is-up' : 'is-down', `${Math.round(longLead ? d.longPct : 100 - d.longPct)}% ${longLead ? 'long' : 'short'}`));
    a.append(h('i', 'stamp-sep'), h('span', null, `${d.traders} traders`));
    return a;
  }

  const ICON_LINK = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"/></svg>';
  const ICON_DONE = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="m5 12.5 4.5 4.5L19 7.5"/></svg>';

  function copyButton(url) {
    const b = h('button', 'stamp-copy');
    b.type = 'button';
    b.innerHTML = ICON_LINK;
    b.title = 'Copy receipt link (unfurls as a live card on X)';
    b.setAttribute('aria-label', 'Copy receipt link');
    b.addEventListener('click', async (ev) => {
      ev.preventDefault();
      await navigator.clipboard.writeText(url);
      b.innerHTML = ICON_DONE;
      b.classList.add('is-done');
      setTimeout(() => { b.innerHTML = ICON_LINK; b.classList.remove('is-done'); }, 1600);
    });
    return b;
  }

  async function stamp(article) {
    const timeLink = article.querySelector('a[href*="/status/"] time')?.closest('a');
    const id = C.statusId(timeLink?.getAttribute('href'));
    const key = id || 'x';
    if (article.dataset.stamp === key) return;
    article.dataset.stamp = key;
    article.querySelector(':scope .stamp')?.remove();

    const handle = C.handleOf(article.querySelector('[data-testid="User-Name"] a[href^="/"]')?.getAttribute('href'));
    const tags = [...new Set([...article.querySelectorAll('[data-testid="tweetText"] a')]
      .map((a) => a.textContent.trim())
      .filter((t) => /^\$[A-Za-z][A-Za-z0-9.]{0,11}$/.test(t))
      .map((t) => t.slice(1).toUpperCase()))].slice(0, 3);
    const call = id && calls[id];
    const isTracked = handle && tracked[handle];
    if (!call && !isTracked && !tags.length) return;

    const [trader, ...tickers] = await Promise.all([
      isTracked ? get(`/api/handle?h=${handle}`) : null,
      ...tags.map((t) => get(`/api/ticker?t=${t}`)),
    ]);
    if (article.dataset.stamp !== key) return; // X reused this node for another tweet meanwhile.

    const box = h('div', 'stamp');
    box.addEventListener('click', (ev) => ev.stopPropagation()); // keep X from opening the tweet
    if (call) box.append(callRow(handle, call));
    const chips = h('div', 'stamp-chips');
    if (trader?.record) chips.append(traderChip(handle, trader));
    for (const t of tickers) if (t?.asset) chips.append(tickerChip(t));
    if (chips.children.length) {
      const share = trader?.record ? `${C.API}/u/${handle}` : `${C.API}/t/${tickers.find((t) => t?.asset)?.asset.symbol}`;
      chips.append(copyButton(share));
      box.append(chips);
    }
    if (!box.children.length) return;

    const bar = [...article.querySelectorAll('[role="group"]')].pop();
    if (bar?.parentNode) bar.parentNode.insertBefore(box, bar);
    else article.append(box);
  }

  let queued = false;
  function scan() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      document.querySelectorAll('article[data-testid="tweet"]').forEach((a) => stamp(a));
    });
  }

  (async () => {
    theme();
    await refresh();
    scan();
    new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
    new MutationObserver(theme).observe(document.body, { attributes: true, attributeFilter: ['style'] });
    setInterval(async () => {
      await refresh();
      document.querySelectorAll('article[data-stamp]').forEach((a) => delete a.dataset.stamp);
      scan();
    }, 120e3);
  })();
})();
