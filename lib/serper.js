import { makeResult } from '../lib/shape.js';

// These platforms have no clean scrape/API path that's both legal and reliable
// (X's API is paid/restrictive, LinkedIn/Facebook are walled and scraping them
// violates their ToS, university listings are scattered across thousands of .edu
// sites). Serper (a Google Search API) gives us title+snippet+link for all of
// them through targeted `site:` queries - this is the basis for the Launcher
// pattern: we show the snippet, the user clicks through to the real source.

const SITE_FILTERS = {
  x: 'site:x.com OR site:twitter.com',
  linkedin: 'site:linkedin.com/posts OR site:linkedin.com/pulse',
  facebook: 'site:facebook.com',
  // .edu domains plus the handful of well-known academic subject-pool / study-recruitment sites.
  university: 'site:*.edu OR site:surveycircle.com OR site:callforparticipants.com OR site:prolific.com',
  general_web: ''
};

// Platforms whose results should always route through the "open original" launcher
// card instead of being treated as fully-scraped content.
const LAUNCH_ONLY = new Set(['x', 'linkedin', 'facebook', 'university', 'general_web']);

export async function fetchViaSerper(query, platform) {
  const siteFilter = SITE_FILTERS[platform] ?? '';
  const q = siteFilter ? `${query} (${siteFilter})` : query;

  const res = await fetch('https://google.serper.dev/search', {
    method: 'POST',
    headers: {
      'X-API-KEY': process.env.SERPER_API_KEY,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ q, num: 20 })
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Serper responded ${res.status}: ${body.slice(0, 300)}`);
  }

  const data = await res.json();
  const organic = data.organic || [];

  return organic.map((item, i) =>
    makeResult({
      id: `${platform}-${Buffer.from(item.link).toString('base64').slice(0, 16)}-${i}`,
      title: item.title,
      content_preview: item.snippet || '',
      full_visible_text: '',
      source_platform: platform,
      source_url: item.link,
      author: undefined,
      timestamp: item.date ? new Date(item.date).toISOString() : new Date().toISOString(),
      institution: platform === 'university' ? extractDomain(item.link) : undefined,
      extraction_confidence_score: 0.6,
      requires_launch: LAUNCH_ONLY.has(platform)
    })
  );
}

function extractDomain(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return undefined;
  }
}
