import test from 'node:test';
import assert from 'node:assert/strict';
import { sincePost, markCall, pickAsset } from '../api/_data.js';

test('sincePost marks long and short from the post price', () => {
  assert.equal(sincePost({ direction: 'long', price: 100 }, 110), 10);
  assert.equal(sincePost({ direction: 'short', price: 100 }, 110), -10);
  assert.equal(sincePost({ direction: 'long', price: null }, 110), null);
  assert.equal(sincePost({ direction: 'long', price: 100 }, null), null);
});

test('markCall: an add is judged from its own post price, not the original entry', () => {
  const m = markCall({ type: 'increase', direction: 'long', price: 44789, positionId: 7 }, { currentPrice: 43810, currentReturnPercentage: -46.4 }, true);
  assert.equal(m.state, 'open');
  assert.equal(m.sincePost, -2.2);
  assert.equal(m.positionReturn, -46.4);
});

test('markCall: exited only when the open-position list was read in full', () => {
  assert.equal(markCall({ type: 'open', direction: 'long', price: 1, positionId: 7 }, undefined, true).state, 'exited');
  assert.equal(markCall({ type: 'open', direction: 'long', price: 1, positionId: 7 }, undefined, false).state, 'unknown');
  assert.equal(markCall({ type: 'open', direction: 'long', price: 1, positionId: null }, undefined, true).state, 'unknown');
  assert.equal(markCall({ type: 'close', direction: 'long', price: 1 }, { currentPrice: 2 }, true).state, 'closed');
});

test('pickAsset prefers the coin over a stock with the same ticker', () => {
  const rs = [{ symbol: 'SOL', resolvedAssetClass: 'stocks' }, { symbol: 'SOL', resolvedAssetClass: 'crypto' }, { symbol: 'SOLV', resolvedAssetClass: 'crypto' }];
  assert.equal(pickAsset(rs, 'SOL').resolvedAssetClass, 'crypto');
  assert.equal(pickAsset([{ symbol: 'NVDA', resolvedAssetClass: 'stocks' }], 'NVDA').symbol, 'NVDA');
  assert.equal(pickAsset(rs, 'XYZ'), null);
});
