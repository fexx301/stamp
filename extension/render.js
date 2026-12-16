// DOM builders for the stamp, shared by the extension and the website.
(function (g) {
  const C = g.StampCore;
  const h = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };

  function link(cls, href, label) {
    const a = h('a', cls);
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener';
    if (label) a.setAttribute('aria-label', label);
    return a;
  }

  // The Stamp mark; its centre keystone takes the call's tone.
  const MARK = '<svg viewBox="247 214 530 600" aria-hidden="true"><path d="M398,353V240Q398,220 415,230L750,423Q767,433 767,453V566L398,353Z"/><path d="M626,671V784Q626,804 609,794L274,601Q257,591 257,571V458L626,671Z"/><polygon class="stamp-key" points="400,381 566,477 624,643 458,547"/></svg>';

  function callRow(handle, call) {
    const e = call.events.find((x) => x.type !== 'close') || call.events[0];
    const p = C.callLine(e);
    const who = (call.trader?.handle || handle || '').replace(/^@/, '').toLowerCase(); // Centaur's own record of who posted it
    const row = link('stamp-call', `${C.API}/u/${who}`, `Stamp: ${p.text}`);
    row.dataset.tone = p.tone;
    const seal = h('span', 'stamp-seal');
    seal.innerHTML = MARK;
    row.append(seal);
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
    if (d.longPct === null) {
      a.append(h('b', null, `$${d.asset.symbol}`), h('span', null, 'no open calls'));
      return a;
    }
    const longLead = d.longPct >= 50;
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
      try {
        await navigator.clipboard.writeText(url);
      } catch {
        return window.open(url, '_blank', 'noopener'); // clipboard blocked: open the receipt instead
      }
      b.innerHTML = ICON_DONE;
      b.classList.add('is-done');
      setTimeout(() => { b.innerHTML = ICON_LINK; b.classList.remove('is-done'); }, 1600);
    });
    return b;
  }

  g.StampRender = { h, link, callRow, meter, traderChip, tickerChip, copyButton };
})(self);
