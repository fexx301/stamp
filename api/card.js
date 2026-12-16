import { ImageResponse } from '@vercel/og';

export const config = { runtime: 'edge' };

const GREEN = '#3ddc97';
const RED = '#ff5d73';
const DIM = '#8b93a7';
const el = (type, style, ...children) => ({ type, props: { style: { display: 'flex', ...style }, children: children.flat() } });
const signed = (n) => (n === null || n === undefined ? 'n/a' : `${n > 0 ? '+' : ''}${n}%`);
const tone = (n) => (n > 0 ? GREEN : n < 0 ? RED : DIM);

function frame(title, subtitle, body) {
  return el('div', { width: '100%', height: '100%', flexDirection: 'column', background: '#0b0e14', color: '#f2f4f8', padding: 56, fontSize: 28 },
    el('div', { fontSize: 22, color: DIM, letterSpacing: 2 }, 'STAMP · CALLS MARKED TO MARKET · CENTAUR DATA'),
    el('div', { fontSize: 64, fontWeight: 700, marginTop: 18 }, title),
    el('div', { fontSize: 28, color: DIM, marginTop: 4 }, subtitle),
    el('div', { flexDirection: 'column', marginTop: 36, flexGrow: 1 }, body),
    el('div', { fontSize: 20, color: DIM }, `as of ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC · not financial advice`));
}

function stat(label, value, color = '#f2f4f8') {
  return el('div', { flexDirection: 'column', marginRight: 64 },
    el('div', { fontSize: 22, color: DIM }, label),
    el('div', { fontSize: 56, fontWeight: 700, color }, value));
}

function traderCard(d) {
  const r = d.record;
  const rows = d.open.slice(0, 4).map((p) =>
    el('div', { fontSize: 30, marginTop: 10 },
      el('div', { width: 260 }, `${p.direction.toUpperCase()} ${p.symbol}`),
      el('div', { color: tone(p.currentReturn) }, signed(p.currentReturn))));
  return frame(d.trader.name, `@${d.trader.handle}`, [
    el('div', {}, stat('30D win rate', r.winRate === null ? 'n/a' : `${r.winRate}%`), stat('30D avg return', signed(r.avgReturn), tone(r.avgReturn)), stat('scored calls', String(r.scored ?? 'n/a'))),
    el('div', { flexDirection: 'column', marginTop: 24 },
      el('div', { fontSize: 22, color: DIM }, `${d.open.length} open call${d.open.length === 1 ? '' : 's'}, live P&L`),
      ...rows),
  ]);
}

function tickerCard(d) {
  const lp = d.longPct ?? 0;
  return frame(`$${d.asset.symbol}`, `${d.asset.name} · ${d.traders} tracked traders in it now`, [
    el('div', {}, stat('long', `${d.long.count}`, GREEN), stat('longs, avg P&L', signed(d.long.avgReturn), tone(d.long.avgReturn)), stat('short', `${d.short.count}`, RED), stat('shorts, avg P&L', signed(d.short.avgReturn), tone(d.short.avgReturn))),
    el('div', { marginTop: 40, height: 28, width: '100%', background: RED, borderRadius: 14 },
      el('div', { width: `${lp}%`, height: 28, background: GREEN, borderRadius: 14 })),
    el('div', { fontSize: 26, color: DIM, marginTop: 12 }, `${lp}% of open calls are long`),
  ]);
}

export default async function handler(req) {
  const url = new URL(req.url);
  const u = url.searchParams.get('u');
  const t = url.searchParams.get('t');
  const api = u ? `/api/handle?h=${encodeURIComponent(u)}` : `/api/ticker?t=${encodeURIComponent(t || '')}`;
  const res = await fetch(new URL(api, url.origin));
  if (!res.ok) return new Response('not found', { status: 404 });
  const d = await res.json();
  return new ImageResponse(d.kind === 'trader' ? traderCard(d) : tickerCard(d), {
    width: 1200,
    height: 630,
    headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' },
  });
}
