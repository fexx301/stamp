import test from 'node:test';
import assert from 'node:assert/strict';
import { sincePost } from '../api/_data.js';

test('sincePost marks long and short from the post price', () => {
  assert.equal(sincePost({ direction: 'long', price: 100 }, 110), 10);
  assert.equal(sincePost({ direction: 'short', price: 100 }, 110), -10);
  assert.equal(sincePost({ direction: 'long', price: null }, 110), null);
  assert.equal(sincePost({ direction: 'long', price: 100 }, null), null);
});
