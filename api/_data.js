import { centaur, centaurAll, pct } from './_centaur.js';

// X handle (lowercase) -> trader, for every X source Centaur tracks.
export async function traderMap() {
  const { results, complete } = await centaurAll('/traders', { sourcePlatforms: 'X', limit: 200 }, 5);
  const handles = {};
  for (const t of results) {
    const h = t.source?.handle?.replace(/^@/, '').toLowerCase();
    if (h) handles[h] = { id: t.id, name: t.name };
  }
  return { handles, complete };
}

async function symbols(assetIds) {
  const ids = [...new Set(assetIds)].slice(0, 200);
  if (!ids.length) return {};
  const d = await centaur('/assets', { assetIds: ids, limit: 200 });
  return Object.fromEntries(d.results.map((a) => [a.id, a.symbol]));
}

export async function handleCard(handle) {
  const h = handle.replace(/^@/, '').toLowerCase();
  const found = await centaur('/traders', { search: h, sourcePlatforms: 'X', limit: 200 }); // fuzzy search: short handles rank low
  const t = found.results.find((r) => r.source?.handle?.replace(/^@/, '').toLowerCase() === h);
  if (!t) return null;
  const [stats, open] = await Promise.all([
    centaur('/traders/stats', { traderIds: t.id }),
    centaurAll('/positions/open', { traderIds: t.id, limit: 200 }, 2),
  ]);
  const s = stats.results[0]?.summary;
  const w = s?.timeBasedPerformances?.['30D'] || {};
  const sym = await symbols(open.results.map((p) => p.assetId));
  const positions = open.results
    .map((p) => ({
      symbol: sym[p.assetId] || `#${p.assetId}`,
      direction: p.direction,
      openAt: p.openAt,
      openPrice: p.openPrice,
      currentReturn: pct(p.currentReturnPercentage),
    }))
    .sort((a, b) => b.openAt.localeCompare(a.openAt));
  return {
    kind: 'trader',
    trader: { id: t.id, name: t.name, handle: t.source.handle, avatarUrl: t.avatarUrl, profileUrl: t.source.profileUrl, audience: t.source.audienceCount },
    record: {
      window: '30D',
      winRate: pct(w.winRatePercentage),
      avgReturn: pct(w.averageReturnPercentage),
      medianReturn: pct(w.medianReturnPercentage),
      scored: w.coverage?.scoredPositionsCount ?? w.positionsCount ?? null,
    },
    bias: s?.directionBias?.label || null,
    open: positions,
    openComplete: open.complete,
  };
}

export async function tickerCard(ticker) {
  const t = ticker.replace(/^\$/, '').toUpperCase();
  const found = await centaur('/assets', { search: t, limit: 20 });
  const a = pickAsset(found.results, t);
  if (!a) return null;
  const open = await centaurAll('/positions/open', { assetIds: a.id, limit: 200 }, 3);
  const side = (d) => {
    const ps = open.results.filter((p) => p.direction === d);
    const rs = ps.map((p) => p.currentReturnPercentage).filter((r) => r !== null && r !== undefined);
    return { count: ps.length, avgReturn: rs.length ? pct(rs.reduce((x, y) => x + y, 0) / rs.length) : null };
  };
  const long = side('long');
  const short = side('short');
  const total = long.count + short.count;
  return {
    kind: 'ticker',
    asset: { id: a.id, symbol: a.symbol, name: a.name, logoUrl: a.logoUrl, assetClass: a.resolvedAssetClass },
    long,
    short,
    longPct: total ? pct((long.count / total) * 100) : null,
    traders: new Set(open.results.map((p) => p.traderId)).size,
    complete: open.complete,
  };
}

// Marked to market from this post's own price, so an "add" post is judged from where it was posted.
export function sincePost(e, current) {
  if (!e.price || current === null || current === undefined) return null;
  const move = (current / e.price - 1) * 100;
  return pct(e.direction === 'short' ? -move : move);
}

// Prefer crypto on a cashtag: CT's $SOL is the coin, not a stock with the same ticker.
export function pickAsset(results, ticker) {
  const matches = results.filter((a) => a.symbol?.toUpperCase() === ticker);
  return matches.find((m) => m.resolvedAssetClass === 'crypto') || matches[0] || null;
}

// The verdict on one call: closed in the post, still open (marked from the post's price), exited since, or unknown.
export function markCall(e, position, listComplete) {
  if (e.type === 'close') return { state: 'closed' };
  if (!e.positionId) return { state: 'unknown' }; // nothing to look up, so no exit can be claimed
  if (position) return { state: 'open', currentPrice: position.currentPrice, sincePost: sincePost(e, position.currentPrice), positionReturn: pct(position.currentReturnPercentage) };
  // A position missing from a truncated list might still be open, so don't claim an exit.
  return { state: listComplete ? 'exited' : 'unknown' };
}

// X status ID -> the call Centaur read from that post, with its live state.
export async function recentCalls() {
  const feed = await centaurAll('/feed', { kinds: 'trade', limit: 100 }, 3);
  const calls = {};
  const traderIds = new Set();
  for (const g of feed.results) {
    const id = g.source?.platform === 'X' && g.source.url?.match(/\/status\/(\d+)/)?.[1];
    if (!id || !g.events?.length) continue;
    calls[id] = {
      trader: g.trader && { id: g.trader.id, name: g.trader.name, handle: g.source.identity?.handle || null, avatarUrl: g.trader.avatarUrl || g.source.identity?.avatarUrl || null },
      url: g.source.url,
      writtenAt: g.writtenAt,
      events: g.events.map((e) => ({
        type: e.type,
        direction: e.direction,
        price: e.price,
        quote: e.quoteSymbol,
        symbol: e.asset?.symbol,
        positionId: e.positionId,
      })),
    };
    if (g.trader?.id) traderIds.add(g.trader.id);
  }
  const ids = [...traderIds].slice(0, 200);
  const queried = new Set(ids);
  const open = ids.length ? await centaurAll('/positions/open', { traderIds: ids, limit: 200 }, 5) : { results: [], complete: true };
  const live = Object.fromEntries(open.results.map((p) => [p.id, p]));
  for (const c of Object.values(calls)) {
    // A trader past the 200-ID cutoff was never asked about, so their calls can't be called exited.
    const complete = open.complete && queried.has(c.trader?.id);
    for (const e of c.events) {
      Object.assign(e, markCall(e, live[e.positionId], complete));
    }
  }
  return { calls, count: Object.keys(calls).length };
}
