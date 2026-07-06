import { Router } from 'express';
import { fetchReddit } from '../lib/reddit.js';
import { fetchCraigslist } from '../lib/craigslist.js';
import { fetchDiscord } from '../lib/discord.js';
import { fetchViaSerper } from '../lib/serper.js';

const router = Router();

// Wraps a connector so one platform failing returns a clear error instead of
// a silent empty array - the whole point of this rebuild is to stop hiding failures.
function handle(fn) {
  return async (req, res) => {
    const query = req.query.q;
    if (!query) return res.status(400).json({ error: 'Missing required query param: q' });

    try {
      const results = await fn(req, query);
      res.json({ results });
    } catch (err) {
      console.error(err);
      res.status(502).json({ error: err.message, results: [] });
    }
  };
}

router.get('/reddit', handle((_req, query) => fetchReddit(query)));
router.get('/craigslist', handle((_req, query) => fetchCraigslist(query)));
router.get('/discord', handle((_req, query) => fetchDiscord(query)));

// platform = x | linkedin | facebook | university | general_web
router.get('/search', handle((req, query) => {
  const platform = req.query.platform || 'general_web';
  return fetchViaSerper(query, platform);
}));

export default router;
