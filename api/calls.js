import { send, fail } from './_centaur.js';
import { recentCalls } from './_data.js';

export default async function handler(req, res) {
  try { send(res, 200, await recentCalls(), 120); } catch (e) { fail(res, e); }
}
