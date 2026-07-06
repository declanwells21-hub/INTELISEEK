import * as cheerio from 'cheerio';
import { makeResult } from '../lib/shape.js';

const DEFAULT_CITIES = ['newyork', 'losangeles', 'chicago', 'sfbay', 'seattle', 'austin'];
// "ggg" = gigs category, where paid studies/focus groups/surveys are most commonly posted.
const CATEGORY = process.env.CRAIGSLIST_CATEGORY || 'ggg';

async function firecrawlScrape(url) {
  const res = await fetch('https://api.firecrawl.dev/v2/scrape', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.FIRECRAWL_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      url,
      formats: ['html'],
      onlyMainContent: false,
      timeout: 30000
    })
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Firecrawl responded ${res.status}: ${body.slice(0, 300)}`);
  }

  const json = await res.json();
  return json?.data?.html || '';
}

// TODO: optional fallback if Firecrawl gets blocked or you want to save Firecrawl credits.
// GeoNode's scraper/proxy API can fetch the raw page through rotating residential proxies;
// wire the exact request shape in per your GeoNode dashboard docs, then call this from
// scrapeOneCity() as a catch-fallback before giving up on a city.
async function geonodeScrapeFallback(_url) {
  throw new Error('GeoNode fallback not configured yet - see TODO in lib/craigslist.js');
}

function parseListingsHtml(html, city) {
  const $ = cheerio.load(html);
  const results = [];

  $('li.cl-search-result, .result-row').each((_, el) => {
    const node = $(el);
    const titleEl = node.find('.title, .result-title').first();
    const title = titleEl.text().trim();
    const href = titleEl.attr('href') || node.find('a').first().attr('href');
    if (!title || !href) return;

    const priceText = node.find('.price, .result-price').first().text().trim();
    const dateAttr = node.find('time').attr('datetime');
    const snippet = node.find('.supertitle, .result-hood').text().trim();

    results.push(
      makeResult({
        id: `craigslist-${city}-${Buffer.from(href).toString('base64').slice(0, 16)}`,
        title,
        content_preview: `${priceText} ${snippet}`.trim(),
        full_visible_text: '',
        source_platform: 'craigslist',
        source_url: href.startsWith('http') ? href : `https://${city}.craigslist.org${href}`,
        author: undefined,
        timestamp: dateAttr ? new Date(dateAttr).toISOString() : new Date().toISOString(),
        tags: [city],
        location: city,
        extraction_confidence_score: 0.7
      })
    );
  });

  return results;
}

async function scrapeOneCity(city, query) {
  const url = `https://${city}.craigslist.org/search/${CATEGORY}?query=${encodeURIComponent(query)}`;
  try {
    const html = await firecrawlScrape(url);
    return parseListingsHtml(html, city);
  } catch (firstErr) {
    try {
      const html = await geonodeScrapeFallback(url);
      return parseListingsHtml(html, city);
    } catch {
      // Both paths failed for this city - don't kill the whole request over one city.
      console.error(`Craigslist scrape failed for ${city}:`, firstErr.message);
      return [];
    }
  }
}

export async function fetchCraigslist(query, cities = DEFAULT_CITIES) {
  const perCity = await Promise.all(cities.map((city) => scrapeOneCity(city, query)));
  return perCity.flat();
}
