import { send, fail } from './_centaur.js';
import { traderMap } from './_data.js';

export default async function handler(req, res) {
  try { send(res, 200, await traderMap(), 3600); } catch (e) { fail(res, e); }
}
