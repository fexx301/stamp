import { send, fail } from './_centaur.js';
import { handleCard } from './_data.js';

export default async function handler(req, res) {
  const h = String(req.query.h || '');
  if (!/^@?\w{1,15}$/.test(h)) return send(res, 400, { error: 'bad handle' });
  try {
    const card = await handleCard(h);
    card ? send(res, 200, card) : send(res, 404, { error: 'not tracked by Centaur' });
  } catch (e) { fail(res, e); }
}
