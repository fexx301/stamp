import { ImageResponse } from '@vercel/og';
import fs from 'node:fs';

const font = (f) => fs.readFileSync(new URL(`../assets/${f}`, import.meta.url));
const FONTS = [
  { name: 'Inter', data: font('Inter-500.ttf'), weight: 500 },
  { name: 'Inter', data: font('Inter-800.ttf'), weight: 800 },
  { name: 'Mono', data: font('JetBrainsMono-500.ttf'), weight: 500 },
  { name: 'Mono', data: font('JetBrainsMono-800.ttf'), weight: 800 },
];

const MARK = `data:image/png;base64,${font('mark.png').toString('base64')}`;
const BG = '#0a0d12';
const PAPER = '#f2eee4';
const INK = { up: '#0b8a57', down: '#d0243c', flat: '#6b7280', warn: '#b5650d' };
const GLOW = { up: 'rgba(0,209,139,0.20)', down: 'rgba(255,77,94,0.18)', flat: 'rgba(138,148,166,0.14)' };
const SCREEN = { up: '#00d18b', down: '#ff4d5e', flat: '#c9d1dc' };

const el = (type, style, ...children) => ({ type, props: { style: { display: 'flex', ...style }, children: children.flat().filter((c) => c !== null && c !== false) } });
const img = (src, style) => ({ type: 'img', props: { src, style } });
const signed = (n) => (n === null || n === undefined ? 'n/a' : `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(Math.round(n * 10) / 10)}%`);
const toneOf = (n) => (n > 0 ? 'up' : n < 0 ? 'down' : 'flat');
const stampTime = () => new Date().toUTCString().slice(5, 22).toUpperCase() + ' UTC';

// The receipt's torn edge: background-coloured diamonds bite into the bottom of the paper.
const tornEdge = () => el('div', { position: 'absolute', left: 0, right: 0, bottom: -11, height: 22, overflow: 'hidden' },
  ...Array.from({ length: 21 }, (_, i) => el('div', { position: 'absolute', left: i * 20 - 4, top: 11, width: 16, height: 16, background: BG, transform: 'rotate(45deg)' })));

async function dataUri(url) {
  if (!url) return null;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(2500) });
    const type = r.headers.get('content-type') || '';
    if (!r.ok || !type.startsWith('image/') || type.includes('svg')) return null;
    return `data:${type};base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}`;
  } catch {
    return null;
  }
}

function avatar(src, label, size) {
  return src
    ? img(src, { width: size, height: size, borderRadius: size / 2, border: '3px solid rgba(255,255,255,0.12)' })
    : el('div', { width: size, height: size, borderRadius: size / 2, background: '#1c2430', color: '#cfd6df', fontSize: size * 0.42, fontWeight: 800, alignItems: 'center', justifyContent: 'center' }, (label || '?').trim()[0].toUpperCase());
}

function line(label, value, tone) {
  return el('div', { alignItems: 'flex-end', marginTop: 12, fontSize: 21 },
    el('div', { fontWeight: 800 }, label),
    el('div', { flexGrow: 1, borderBottom: '2px dotted #b9b2a3', margin: '0 10px 6px' }),
    el('div', { fontWeight: 800, color: tone ? INK[tone] : '#1b1d21' }, value));
}

function rubberStamp(text, sub, tone) {
  const ink = INK[tone];
  return el('div', { position: 'absolute', right: 22, bottom: 30, transform: 'rotate(-9deg)', opacity: 0.88 },
    el('div', { border: `5px solid ${ink}`, borderRadius: 14, padding: 4 },
      el('div', { border: `2px solid ${ink}`, borderRadius: 9, padding: '8px 18px', flexDirection: 'column', alignItems: 'center', color: ink },
        el('div', { fontFamily: 'Inter', fontWeight: 800, fontSize: 34, letterSpacing: 2, whiteSpace: 'nowrap' }, text),
        el('div', { fontFamily: 'Mono', fontWeight: 800, fontSize: 14, letterSpacing: 4, marginTop: 2 }, sub))));
}

function receipt({ title, number, rows, totals, stamp }) {
  return el('div', { position: 'absolute', right: 70, top: 58, width: 390, flexDirection: 'column', transform: 'rotate(1.6deg)' },
    el('div', { flexDirection: 'column', background: PAPER, color: '#1b1d21', fontFamily: 'Mono', padding: '30px 30px 168px', boxShadow: '0 40px 80px rgba(0,0,0,0.55)', borderRadius: '6px 6px 0 0', position: 'relative' },
      el('div', { justifyContent: 'space-between', fontSize: 17, fontWeight: 800, letterSpacing: 3 }, el('div', {}, title), el('div', { color: '#8a8373' }, number)),
      el('div', { borderTop: '2px dashed #b9b2a3', marginTop: 16, marginBottom: 4 }),
      ...rows,
      el('div', { borderTop: '2px dashed #b9b2a3', marginTop: 18, marginBottom: 2 }),
      ...totals,
      stamp,
      tornEdge()));
}

function frame(tone, left, right) {
  return el('div', { width: '100%', height: '100%', background: BG, backgroundImage: `radial-gradient(circle at 82% 18%, ${GLOW[tone]}, transparent 55%)`, color: '#eef1f5', fontFamily: 'Inter', position: 'relative' },
    el('div', { flexDirection: 'column', width: 680, padding: '54px 0 44px 66px' }, ...left),
    right);
}

function brand() {
  return el('div', { alignItems: 'center', fontFamily: 'Mono', fontSize: 18, letterSpacing: 4, color: '#8a94a6' },
    img(MARK, { width: 28, height: 32, marginRight: 14 }),
    el('div', { fontWeight: 800, color: '#eef1f5' }, 'STAMP'),
    el('div', { marginLeft: 12 }, '· CALLS MARKED TO MARKET'));
}

// Satori wraps boxes, not text runs, so give each word its own box to flow as a sentence.
function headline(lead, color, rest) {
  return el('div', { flexWrap: 'wrap', marginTop: 40, fontSize: 58, fontWeight: 800, lineHeight: 1.08, letterSpacing: -1.6 },
    lead && el('div', { color, marginRight: 14 }, lead),
    ...rest.split(' ').map((w) => el('div', { marginRight: 14 }, w)));
}

function footer(path) {
  return el('div', { marginTop: 'auto', fontFamily: 'Mono', fontSize: 15, letterSpacing: 0.5, color: '#5b6577', whiteSpace: 'nowrap' }, `${path} · ${stampTime()} · CENTAUR DATA`);
}

export async function traderCard(d) {
  const r = d.record;
  const tone = toneOf(r.avgReturn);
  const pic = await dataUri(d.trader.avatarUrl);
  const rows = d.open.slice(0, 5).map((p) => line(`${p.direction === 'long' ? 'LONG ' : 'SHORT'} ${p.symbol}`, signed(p.currentReturn), toneOf(p.currentReturn)));
  if (d.open.length > 5) rows.push(el('div', { marginTop: 10, fontSize: 17, color: '#8a8373' }, `+ ${d.open.length - 5} more open`));
  if (!rows.length) rows.push(el('div', { marginTop: 14, fontSize: 19, color: '#8a8373' }, 'NO OPEN CALLS'));
  const verdict = r.avgReturn === null ? ['NO RECORD', 'NOT ENOUGH CALLS'] : r.avgReturn > 0 ? ['IN THE GREEN', '30-DAY RECORD'] : r.avgReturn < 0 ? ['IN THE RED', '30-DAY RECORD'] : ['FLAT', '30-DAY RECORD'];
  return frame(tone, [
    brand(),
    el('div', { alignItems: 'center', marginTop: 46 },
      avatar(pic, d.trader.name, 78),
      el('div', { flexDirection: 'column', marginLeft: 20 },
        el('div', { fontSize: 38, fontWeight: 800, letterSpacing: -0.5 }, d.trader.name.slice(0, 26)),
        el('div', { fontFamily: 'Mono', fontSize: 21, color: '#8a94a6', marginTop: 2 }, `@${d.trader.handle}`))),
    r.winRate === null
      ? headline(null, null, 'No scored calls in the last 30 days.')
      : headline(`${Math.round(r.winRate)}%`, SCREEN[toneOf(r.winRate - 50)], 'of their calls won in the last 30 days.'),
    el('div', { marginTop: 20, fontFamily: 'Mono', fontSize: 21, color: '#8a94a6' },
      el('div', {}, 'avg return '), el('div', { color: SCREEN[tone], fontWeight: 800, margin: '0 10px' }, signed(r.avgReturn)), el('div', {}, `· ${r.scored ?? 0} calls scored`)),
    footer(`stamp-calls.vercel.app/u/${d.trader.handle}`),
  ], receipt({
    title: 'OPEN CALLS',
    number: `№ ${String(d.trader.id).padStart(5, '0')}`,
    rows,
    totals: [line('30D WIN RATE', r.winRate === null ? 'n/a' : `${Math.round(r.winRate)}%`), line('30D AVG', signed(r.avgReturn), tone)],
    stamp: rubberStamp(verdict[0], verdict[1], r.avgReturn === null ? 'flat' : tone),
  }));
}

export async function tickerCard(d) {
  const none = d.longPct === null; // an asset Centaur knows, with no open calls on it
  const lp = d.longPct ?? 50;
  const longSide = lp >= 50;
  const lead = Math.round(longSide ? lp : 100 - lp);
  const crowd = none ? ['NO OPEN CALLS', 'NOBODY TRACKED IS IN'] : lead >= 70 ? [`CROWDED ${longSide ? 'LONG' : 'SHORT'}`, `${lead}% ON ONE SIDE`] : ['SPLIT', 'NO CLEAR CROWD'];
  const winner = (d.long.avgReturn ?? 0) >= (d.short.avgReturn ?? 0) ? 'up' : 'down';
  const pic = await dataUri(d.asset.logoUrl);
  const sideLine = (side, s) => `the ${side} are ${s.avgReturn === null ? 'unpriced' : `${s.avgReturn >= 0 ? 'up' : 'down'} ${Math.abs(Math.round(s.avgReturn * 10) / 10)}%`}`;
  return frame(none ? 'flat' : winner, [
    brand(),
    el('div', { alignItems: 'center', marginTop: 46 },
      avatar(pic, d.asset.symbol, 78),
      el('div', { flexDirection: 'column', marginLeft: 20 },
        el('div', { fontSize: 44, fontWeight: 800, letterSpacing: -0.5 }, `$${d.asset.symbol}`),
        el('div', { fontFamily: 'Mono', fontSize: 21, color: '#8a94a6', marginTop: 2 }, `${d.asset.name} · ${d.traders} tracked traders`))),
    none ? headline(null, null, 'No tracked trader has an open call on it.') : headline(`${lead}%`, SCREEN[longSide ? 'up' : 'down'], `of tracked traders are ${longSide ? 'long' : 'short'}.`),
    el('div', { marginTop: 20, fontFamily: 'Mono', fontSize: 21, color: '#8a94a6' }, none ? 'zero open positions right now' : `${sideLine('longs', d.long)}, ${sideLine('shorts', d.short)}`),
    el('div', { marginTop: 22, width: 560, height: 12, borderRadius: 6, background: none ? '#2a303b' : SCREEN.down },
      el('div', { width: `${none ? 0 : lp}%`, height: 12, borderRadius: 6, background: SCREEN.up })),
    footer(`stamp-calls.vercel.app/t/${d.asset.symbol}`),
  ], receipt({
    title: 'POSITIONING',
    number: `$${d.asset.symbol}`,
    rows: [
      line(`LONG  ×${d.long.count}`, signed(d.long.avgReturn), toneOf(d.long.avgReturn)),
      line(`SHORT ×${d.short.count}`, signed(d.short.avgReturn), toneOf(d.short.avgReturn)),
    ],
    totals: [line('TRADERS', String(d.traders)), line('LONG SHARE', none ? 'n/a' : `${Math.round(lp)}%`)],
    stamp: rubberStamp(crowd[0], crowd[1], !none && lead >= 70 ? 'warn' : 'flat'), // a crowd is a caution, whichever side
  }));
}

export async function render(d) {
  return new ImageResponse(await (d.kind === 'trader' ? traderCard(d) : tickerCard(d)), {
    width: 1200,
    height: 630,
    fonts: FONTS,
    headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=86400' },
  });
}

export async function GET(req) {
  const url = new URL(req.url);
  const u = url.searchParams.get('u');
  const t = url.searchParams.get('t');
  const api = u ? `/api/handle?h=${encodeURIComponent(u)}` : `/api/ticker?t=${encodeURIComponent(t || '')}`;
  const res = await fetch(new URL(api, url.origin));
  if (!res.ok) return new Response('not found', { status: 404 });
  return render(await res.json());
}
