# Insights Discovery Backend

Real server-side connectors for Reddit, Craigslist, Discord, and search-based
discovery (General Web, University Research, X, LinkedIn, Facebook). This
replaces the browser-side connectors that were failing silently.

## 1. Deploy to Render

1. Push this `backend/` folder to its own GitHub repo (or a subfolder of your existing repo).
2. Render dashboard → **New > Web Service** → connect the repo.
3. Root Directory: `backend` (if it's a subfolder).
4. Build Command: `npm install`
5. Start Command: `npm start`
6. Instance Type: **Free** to start.
7. Add every variable from `.env.example` under **Environment**:
   - `FRONTEND_ORIGINS` - the exact origin your Dala app is served from (check the browser
     address bar, e.g. `https://yourapp.dala.gebeya.com` - no trailing slash, no path).
   - `REDDIT_USER_AGENT` - any descriptive string with a way to reach you.
   - `SERPER_API_KEY`, `FIRECRAWL_API_KEY` - your existing keys.
   - `DISCORD_BOT_TOKEN`, `DISCORD_CHANNEL_IDS` - see step 2 below.
8. Deploy. Render gives you a URL like `https://insights-discovery-backend.onrender.com`.
9. Confirm it's alive: visit `https://<your-render-url>/health` - should return `{"status":"ok"}`.

**Cold starts:** on the free tier this service sleeps after 15 minutes idle and takes
30-60s to wake on the next request. That first search after a break will be slow, not broken.
If that's disruptive, the Starter plan ($7/mo) removes sleep entirely.

## 2. Set up the Discord bot (only needed if you want Discord results)

1. https://discord.com/developers/applications → **New Application**.
2. **Bot** tab → Reset Token → copy it into `DISCORD_BOT_TOKEN`.
3. Under **Privileged Gateway Intents**, enable **Message Content Intent** (required to read message text).
4. **OAuth2 > URL Generator** → scope `bot` → permissions `View Channel`, `Read Message History` →
   open the generated URL and invite the bot to whichever servers you want monitored.
5. Enable Developer Mode in your own Discord client (User Settings > Advanced), then
   right-click each channel you want searched → **Copy Channel ID** → put the comma-separated
   list in `DISCORD_CHANNEL_IDS`.

Important: this bot can only ever see servers you've personally invited it into. There's no
official way for a bot to search all of Discord - that's a deliberate platform restriction,
not a limitation of this code.

## 3. Point the Dala frontend at this backend

The frontend currently calls a relative `/api/...` path, assuming a same-origin backend that
doesn't exist. It needs to call your Render URL instead.

In `src/lib/search-service.ts`, change:

```ts
const API_BASE = '/api';
```
to:
```ts
const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';
```

Then set `VITE_API_BASE_URL=https://<your-render-url>/api` as an environment variable
wherever Dala builds the frontend. If Dala doesn't expose a way to set build-time env vars,
you can hardcode the Render URL directly as a fallback - just know you'll need to update it
in code if the Render URL ever changes.

Since I can't push directly into your Dala project, the cleanest path is to paste this
prompt into Dala's chat once you have your Render URL:

> Update `src/lib/search-service.ts`: replace the Reddit, Craigslist, and Discord connector
> functions to call `GET {RENDER_URL}/api/discovery/reddit?q=<query>`,
> `GET {RENDER_URL}/api/discovery/craigslist?q=<query>`, and
> `GET {RENDER_URL}/api/discovery/discord?q=<query>` respectively, each returning
> `{ results: DiscoveryResult[] }`. Add new connector functions for general_web, university,
> x, linkedin, and facebook that call `GET {RENDER_URL}/api/discovery/search?q=<query>&platform=<platform>`.
> Remove the Telegram, ResearchGate, and ResearchHub connectors and platform types entirely.
> Replace {RENDER_URL} with your actual URL.

## Known gaps to be aware of

- **Craigslist selectors**: `lib/craigslist.js` parses Craigslist's current HTML structure
  with `cheerio`. Craigslist changes its markup occasionally - if results come back empty,
  check the selectors against a fresh Firecrawl scrape output first.
- **GeoNode fallback**: stubbed out in `lib/craigslist.js` (`geonodeScrapeFallback`) since I
  didn't have your GeoNode account's exact API shape to verify against. Fill it in per your
  GeoNode dashboard docs if Firecrawl starts getting blocked.
- **University/General Web coverage**: Serper's `site:*.edu` filter is broad. If results are
  too noisy, narrow `SITE_FILTERS.university` in `lib/serper.js` to specific known
  study-recruitment sites you trust.
