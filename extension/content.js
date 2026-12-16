(() => {
  const C = self.StampCore;
  const { h, callRow, traderChip, tickerChip, copyButton } = self.StampRender;
  const get = (path) => new Promise((ok) => chrome.runtime.sendMessage({ type: 'get', path }, (r) => ok(chrome.runtime.lastError ? { error: 'offline' } : r)));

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

  async function stamp(article) {
    // Works on both X frontends: no data-testid or <time> needed, only links and roles.
    if (article.parentElement?.closest('[role="article"]')) return; // a quoted post inside another
    // A quoted post sits in a nested [role="link"] card with its own permalink and cashtags: skip it.
    const own = (el) => { const q = el.closest('[role="link"]'); return !q || !article.contains(q); };
    const anchors = [...article.querySelectorAll('a')].filter(own);
    const links = anchors.filter((l) => l.getAttribute('href')?.startsWith('/'));
    const permalink = links.map((l) => l.getAttribute('href')).find((href) => C.authorOf(href));
    const id = C.statusId(permalink);
    const key = id || 'x';
    if (article.dataset.stamp === key) return;
    article.dataset.stamp = key;
    article.querySelector(':scope .stamp')?.remove();

    const handle = C.authorOf(permalink) || links.map((l) => C.handleOf(l.getAttribute('href'))).find(Boolean);
    const tags = [...new Set(anchors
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
    const priced = tickers.filter((t) => t?.asset && t.longPct !== null); // a cashtag nobody tracked is in adds noise
    for (const t of priced) chips.append(tickerChip(t));
    if (chips.children.length) {
      const share = trader?.record ? `${C.API}/u/${handle}` : `${C.API}/t/${priced[0]?.asset.symbol}`;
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
      document.querySelectorAll('[role="article"]').forEach((a) => stamp(a));
    });
  }

  (async () => {
    theme();
    await refresh();
    scan();
    new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
    new MutationObserver(theme).observe(document.body, { attributes: true, attributeFilter: ['style'] });
    // Re-read every 2 minutes; if the first load failed (offline, slow network), retry after 10 s instead.
    const next = () => setTimeout(tick, Object.keys(tracked).length ? 120e3 : 10e3);
    const tick = async () => {
      await refresh();
      document.querySelectorAll('[data-stamp]').forEach((a) => delete a.dataset.stamp);
      scan();
      next();
    };
    next();
  })();
})();
