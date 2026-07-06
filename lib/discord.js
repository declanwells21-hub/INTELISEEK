import { makeResult } from '../lib/shape.js';

// Deliberately NOT using a persistent Gateway/WebSocket connection here.
// Render's free tier sleeps after 15 min idle, which would kill a long-lived socket anyway.
// Instead: on each search, pull the last ~100 messages from each channel the bot has
// joined and filter by keyword. This only ever sees servers you've invited the bot into -
// there is no way for a bot to "search all of Discord."
export async function fetchDiscord(query) {
  const token = process.env.DISCORD_BOT_TOKEN;
  const channelIds = (process.env.DISCORD_CHANNEL_IDS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (!token || channelIds.length === 0) {
    return [];
  }

  const perChannel = await Promise.all(
    channelIds.map((channelId) => fetchChannelMatches(channelId, token, query))
  );

  return perChannel.flat();
}

async function fetchChannelMatches(channelId, token, query) {
  const res = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages?limit=100`, {
    headers: { Authorization: `Bot ${token}` }
  });

  if (!res.ok) {
    console.error(`Discord channel ${channelId} responded ${res.status}`);
    return [];
  }

  const messages = await res.json();
  const q = query.toLowerCase();

  return messages
    .filter((m) => m.content && m.content.toLowerCase().includes(q))
    .map((m) =>
      makeResult({
        id: `discord-${m.id}`,
        title: m.content.slice(0, 120),
        content_preview: m.content.slice(0, 400),
        full_visible_text: m.content,
        source_platform: 'discord',
        source_url: `https://discord.com/channels/${m.guild_id || '@me'}/${channelId}/${m.id}`,
        author: m.author?.username,
        timestamp: m.timestamp,
        extraction_confidence_score: 0.85
      })
    );
}
