import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ctx = { self: {} };
vm.runInNewContext(fs.readFileSync(new URL('../extension/core.js', import.meta.url), 'utf8'), ctx);
const C = ctx.self.StampCore;

test('parses tweet links and profile links', () => {
  assert.equal(C.statusId('/eliz883/status/2133137074131984828/analytics'), '2133137074131984828');
  assert.equal(C.statusId('/home'), null);
  assert.equal(C.handleOf('/Flood_Trader'), 'flood_trader');
  assert.equal(C.handleOf('/i/status/1'), null);
});

test('call lines say where the call stands', () => {
  assert.match(C.callLine({ type: 'open', direction: 'long', symbol: 'ETH', price: 3412.5, state: 'open', sincePost: 4.2 }).text, /LONG ETH @ 3,413 → \+4.2% · since post · still in/);
  assert.equal(C.callLine({ type: 'open', direction: 'short', symbol: 'SOL', price: 120, state: 'exited' }).tone, 'warn');
  assert.match(C.callLine({ type: 'close', direction: 'long', symbol: 'BTC', price: 90000, state: 'closed' }).text, /^closed · LONG BTC @ 90,000 · closed in this post$/);
  assert.equal(C.callLine({ type: 'open', direction: 'long', symbol: 'X', price: 1, state: 'unknown' }).tone, 'flat');
});

test('ticker line leads with the majority side', () => {
  const d = { asset: { symbol: 'BTC' }, longPct: 21.2, traders: 9, long: { avgReturn: -2 }, short: { avgReturn: 3 } };
  assert.match(C.tickerLine(d).text, /78.8% short/);
});

test('a cashtag with no open calls reads as none, not as 100% short', () => {
  const d = { asset: { symbol: 'PEPE' }, long: { count: 0, avgReturn: null }, short: { count: 0, avgReturn: null }, longPct: null, traders: 0 };
  assert.equal(C.tickerLine(d).text, '$PEPE: no open calls from tracked traders');
});

test('the author comes from the permalink, and X routes are never handles', () => {
  assert.equal(C.authorOf('/ThinkingUSD/status/2133034950949581310'), 'thinkingusd');
  assert.equal(C.authorOf('/ThinkingUSD/status/2133034950949581310/photo/1'), 'thinkingusd');
  assert.equal(C.authorOf('/i/status/1'), null);
  assert.equal(C.authorOf('/ThinkingUSD'), null);
  for (const r of ['/home', '/explore', '/i', '/grok', '/search']) assert.equal(C.handleOf(r), null);
});
