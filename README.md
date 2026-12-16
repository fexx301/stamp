<p align="center"><img src="docs/logo.png" alt="Stamp" width="520"></p>

# Stamp

**Every crypto call on your X timeline, marked to market.**

A trader posts "long BTC here" and 40,000 people read it. None of them can see, from the tweet alone, whether that call is up or down now, whether the trader is still in it, or how their last 30 days of calls went. Stamp is a Chrome extension that writes that receipt under the post, using live data from the [Centaur API](https://docs.centaur.io).

- **Live site:** https://stamp-calls.vercel.app
- **Try it without installing:** the [live tape](https://stamp-calls.vercel.app/#tape), a trader page such as [/u/thinkingusd](https://stamp-calls.vercel.app/u/thinkingusd), or a ticker page such as [/t/BTC](https://stamp-calls.vercel.app/t/BTC)

![Stamp landing page with a live stamped call](docs/landing.png)

## What you see on X

| Stamp | Where it appears | What it says |
|---|---|---|
| **The call** | Under a post that Centaur read as a trade | Side, asset and entry price; the P&L since that post; **still in** or **Exited** |
| **The caller** | Under any post by one of the ~336 traders Centaur tracks on X | 30-day win rate, 30-day average return, open calls |
| **The cashtag** | Under any post that mentions `$BTC`, `$SOL`, `$NVDA`... | How tracked traders are positioned now (% long or short, trader count) |

Click any stamp to open the full page. The link button copies a receipt URL whose page carries a live `og:image` card (`twitter:card` = `summary_large_image`), so the link previews as an image when you reply with it under a call:

![Live card for $BTC](docs/card-btc.png)
![Live card for a trader](docs/card-trader.png)

## How Centaur data drives it

Every number comes from the Centaur API v2. The browser never sees the API key: the extension and the site call this app's routes, and those call Centaur from the server.

| Stamp route | Centaur reads | What we derive (and label as ours) |
|---|---|---|
| `GET /api/calls` | `GET /feed?kinds=trade` (last ~300 posts), then `GET /positions/open` for those traders | Maps each X post (by the status ID in `source.url`) to its trade events. **P&L since the post** = current price vs that post's own price, signed by side. A call is **Exited** when its position is no longer open; if Centaur had more open positions than we read, the state says unknown instead |
| `GET /api/traders` | `GET /traders?sourcePlatforms=X` (all pages) | X handle → Centaur trader, so the extension knows which authors to stamp |
| `GET /api/handle?h=` | `GET /traders?search=`, `GET /traders/stats`, `GET /positions/open`, `GET /assets` | The caller chip and the trader page: 30D win rate, average and median return, scored calls, open calls with live P&L |
| `GET /api/ticker?t=` | `GET /assets?search=`, `GET /positions/open?assetIds=` | Long/short split, trader count, average P&L of each side. A cashtag prefers the crypto asset when a stock shares the ticker |
| `/u/:handle`, `/t/:ticker`, `/api/card` | The two routes above | Share pages with `og:image` cards rendered on the server (`@vercel/og`) |

## Run it in 10 minutes

You need Node 20+ and a Centaur API key (create one at app.centaur.io → Settings → API Keys).

```bash
git clone https://github.com/fexx301/stamp.git && cd stamp
npm install
echo "CENTAUR_API_KEY=your-key" > .env
npx vercel link         # once; a free Vercel account is enough
npm run build           # copies the stamp files the site shares into public/ext
npx vercel dev          # serves the site and /api on http://localhost:3000
npm test                # unit tests for the pure helpers
```

Check it:

```bash
curl -s localhost:3000/api/ticker?t=BTC
curl -s localhost:3000/api/calls | head -c 400
```

### Load the extension

1. Download `stamp-extension.zip` from [Releases](https://github.com/fexx301/stamp/releases/latest) and unzip it. From a clone, you can use the `extension/` folder directly.
2. Open `chrome://extensions` and switch on **Developer mode**.
3. Click **Load unpacked**, choose the folder, and open x.com. Visit a tracked trader such as `x.com/thinkingusd`, or search `$BTC`.

The extension calls the hosted API at `https://stamp-calls.vercel.app`. To point it at your own deployment, change `API` in `extension/core.js` and `host_permissions` in `extension/manifest.json`.

### Deploy your own

```bash
npx vercel link
npx vercel env add CENTAUR_API_KEY production
npx vercel deploy --prod
```

## How it is built

```
extension/   Chrome MV3 extension
  core.js      pure helpers (parsing, formatting, the call verdict); unit tested
  render.js    builds the stamp DOM; also used by the website, so both show the same stamp
  content.js   finds tweets on x.com, matches author, status ID and cashtags, inserts stamps
  background.js fetches from the API (avoids CORS on x.com) with a small cache
api/         Vercel functions
  _centaur.js  the only code that talks to Centaur (x-api-key, timeout, typed errors, paging)
  _data.js     the reads and derivations in the table above
  card.js      1200x630 PNG cards; page.js share pages; calls/traders/handle/ticker JSON
public/      the website (landing page, live tape, styles)
```

**Rate limits.** Centaur allows 1,000 requests an hour per key. Every API route sends `Cache-Control: s-maxage` (calls 2 min, handle and ticker pages 5 min, trader directory 1 h), so the Vercel CDN answers repeat requests and Centaur load grows with distinct handles and tickers, not with users. With `stale-while-revalidate`, the CDN serves the last good copy at once and refreshes in the background, so no visitor waits on a cold Centaur read. The extension adds its own short cache per browser.

**X's page.** X shipped a new frontend in December 2026 with no `data-testid` attributes and no `<time>` element. The content script relies only on what both frontends share: posts are `[role="article"]`, the author is the first `/handle` link, the call is matched by the `/status/<id>` link, cashtags by their link text, and the stamp goes above the action bar (`[role="group"]`). Verified on real x.com on Dec 16, 2026. If X changes this markup, stamps stop appearing; nothing else on the page breaks.

## Limits, stated plainly

- P&L is the price move since the post at Centaur's stored price, not realised profit, and excludes fees and sizing.
- Only posts Centaur has read as trades get a call stamp: about 34 X posts a day (196 between Dec 10 and Dec 16, 2026), from the last ~300 feed items. Caller and cashtag stamps cover far more of the timeline.
- "Exited" means the position is no longer open in Centaur's record. It doesn't say when or at what price the trader got out.
- Stamp shows Centaur's numbers and links to the original posts. It never stores or reprints post text.
- Not financial advice.
