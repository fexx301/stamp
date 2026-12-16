(() => {
  const C = self.StampCore;
  const R = self.StampRender;
  const $ = (s) => document.querySelector(s);
  const json = (p) => fetch(p).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const ago = (iso) => {
    const m = Math.max(1, Math.round((Date.now() - Date.parse(iso)) / 60000));
    return m < 60 ? `${m}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`;
  };
  const toneOf = (c) => C.callLine(c.events.find((e) => e.type !== 'close') || c.events[0]).tone;
  const handleOf = (c) => (c.trader?.handle || '').replace(/^@/, '').toLowerCase();
  // The caller's real X picture, falling back to their initial if it fails to load.
  function avatar(el, c) {
    const initial = (c.trader?.name || '?').trim()[0]?.toUpperCase() || '?';
    el.textContent = initial;
    const src = c.trader?.avatarUrl;
    if (!src) return el;
    const img = new Image();
    img.alt = '';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => el.replaceChildren(img);
    img.src = src.replace('_normal.', '_bigger.');
    return el;
  }

  let known = {}; // tracked X handles, filled by load()
  $('#lookup').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = e.target.q.value.trim();
    if (!v) return;
    // A bare word is a handle if Centaur tracks it, otherwise a ticker ("btc" means $BTC).
    const asTicker = v.startsWith('$') || (!v.startsWith('@') && !known[v.toLowerCase()]);
    location.href = asTicker ? `/t/${encodeURIComponent(v.replace(/^\$/, ''))}` : `/u/${encodeURIComponent(v.replace(/^@/, ''))}`;
  });

  function stampBox(c) {
    const box = R.h('div', 'stamp');
    box.append(R.callRow(handleOf(c), c));
    return box;
  }

  function tapeRow(c, i) {
    const row = R.h('article', 'tape-row');
    row.style.setProperty('--i', Math.min(i, 12)); // stagger the first rows in, cap the wait
    if (shown.has(c.url)) row.classList.add('seen'); // the 2-minute refresh only animates new calls
    shown.add(c.url);
    row.dataset.tone = toneOf(c);
    const head = R.h('div', 'tape-head');
    const av = avatar(R.h('span', 'tape-av'), c);
    const who = R.link('tape-who', `/u/${handleOf(c)}`);
    who.append(R.h('b', null, c.trader?.name || 'Unknown'), R.h('span', null, `@${handleOf(c)}`));
    const meta = R.link('tape-post', c.url, 'Open the post on X');
    meta.textContent = `${ago(c.writtenAt)} ↗`;
    head.append(av, who, meta);
    row.append(head, stampBox(c));
    return row;
  }

  let filter = 'all';
  const shown = new Set();
  let heroUrl = null;
  let list = [];
  function renderTape() {
    const el = $('#tape-list');
    const rows = list.filter((c) => filter === 'all' || toneOf(c) === filter).slice(0, 24);
    el.replaceChildren(...(rows.length ? rows.map(tapeRow) : [R.h('p', 'empty', 'Nothing in this bucket right now.')]));
  }
  document.querySelectorAll('.filters button').forEach((b) =>
    b.addEventListener('click', () => {
      document.querySelectorAll('.filters button').forEach((x) => x.classList.toggle('on', x === b));
      filter = b.dataset.f;
      shown.clear();
      renderTape();
    }));

  async function load() {
    const [calls, traders] = await Promise.all([json('/api/calls'), json('/api/traders')]);
    if (traders?.handles) {
      known = traders.handles;
      $('#n-traders').textContent = Object.keys(known).length;
    }
    if (!calls?.calls) return;
    list = Object.values(calls.calls).filter((c) => handleOf(c)).sort((a, b) => b.writtenAt.localeCompare(a.writtenAt));
    const events = list.map((c) => c.events.find((e) => e.type !== 'close')).filter(Boolean);
    $('#n-calls').textContent = list.length;
    $('#n-open').textContent = events.filter((e) => e.state === 'open').length;
    $('#n-exited').textContent = events.filter((e) => e.state === 'exited').length;
    renderTape();

    // Hero: the newest call that is still live, with the caller's record chip under it.
    const hero = list.find((c) => toneOf(c) === 'up' || toneOf(c) === 'down') || list[0];
    if (hero) {
      const h = handleOf(hero);
      $('#hero-tweet .tw-head').replaceChildren(R.h('b', null, hero.trader.name), R.h('span', null, `@${h} · ${ago(hero.writtenAt)}`));
      avatar($('#hero-tweet .tw-av'), hero);
      $('#hero-link').href = hero.url;
      // The post's words stay on X (Centaur's terms), so the mock says so instead of faking them.
      const quote = R.link('tw-quote', hero.url, 'Read the post on X');
      quote.append(R.h('span', null, 'The post itself stays on X. Stamp adds only the receipt.'), R.h('b', null, 'Read it ↗'));
      $('#hero-tweet .tw-text, #hero-tweet .tw-quote').replaceWith(quote); // .tw-quote after the first load
      const box = stampBox(hero);
      const same = hero.url === heroUrl;
      heroUrl = hero.url;
      box.classList.toggle('seen', same);
      const trader = await json(`/api/handle?h=${h}`);
      if (trader?.record) {
        const chips = R.h('div', 'stamp-chips');
        chips.append(R.traderChip(h, trader));
        box.append(chips);
        const demo = R.h('div', 'stamp');
        demo.classList.toggle('seen', same);
        demo.append(R.traderChip(h, trader));
        $('#demo-trader').replaceChildren(demo);
      }
      $('#hero-tweet .tw-stamp').replaceChildren(box);
    }
    const exited = list.find((c) => toneOf(c) === 'warn');
    if (exited) $('#demo-call').replaceChildren(stampBox(exited));
  }

  json('/api/ticker?t=BTC').then((d) => {
    if (!d?.asset) return;
    const box = R.h('div', 'stamp');
    box.append(R.tickerChip(d));
    $('#demo-ticker').replaceChildren(box);
  });

  load();
  setInterval(load, 120e3);
})();
