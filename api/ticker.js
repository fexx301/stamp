import { send, fail } from './_centaur.js';
import { tickerCard } from './_data.js';

export default async function handler(req, res) {
  const t = String(req.query.t || '');
  if (!/^\$?[A-Za-z0-9.]{1,12}$/.test(t)) return send(res, 400, { error: 'bad ticker' });
  try {
    const card = await tickerCard(t);
    card ? send(res, 200, card) : send(res, 404, { error: 'no Centaur asset' });
  } catch (e) { fail(res, e); }
}
