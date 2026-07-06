import { makeResult } from '../lib/shape.js';

// Reddit's public search.json works without OAuth for reading public posts,
// but it silently rate-limits/blocks requests without a descriptive User-Agent.
// This must run server-side: Reddit does not send CORS headers for browser calls.
export async function fetchReddit(query) {
  const ua = process.env.REDDIT_USER_AGENT || 'web:insights-discovery:v1.0 (contact: unset)';
  const url = `https://www.reddit.com/search.json?q=${encodeURIComponent(query)}&sort=new&limit=25`;

  const res = await fetch(url, {
    headers: { 'User-Agent': ua }
  });

  if (!res.ok) {
    // 429 = rate limited, 403 = blocked UA. Surface the real reason instead of failing silently.
    throw new Error(`Reddit responded ${res.status} ${res.statusText}`);
  }

  const data = await res.json();
  const posts = data?.data?.children || [];

  return posts.map((p) => {
    const d = p.data;
    return makeResult({
      id: `reddit-${d.id}`,
      title: d.title,
      content_preview: (d.selftext || '').slice(0, 400),
      full_visible_text: d.selftext || '',
      source_platform: 'reddit',
      source_url: `https://www.reddit.com${d.permalink}`,
      author: d.author,
      timestamp: new Date(d.created_utc * 1000).toISOString(),
      tags: [d.subreddit],
      engagement_metrics: { upvotes: d.ups, comments: d.num_comments },
      extraction_confidence_score: 0.9
    });
  });
}
