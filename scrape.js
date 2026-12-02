// Pulls headlines and links only. Never stores article text.
const fs = require('fs');
const Parser = require('rss-parser');
const config = JSON.parse(fs.readFileSync('config.json', 'utf8'));
const parser = new Parser({
  timeout: 20000,
  headers: { 'User-Agent': 'Mozilla/5.0 (compatible; MikePumaSiteBot/1.0)' }
});

const clean = (s = '') =>
  s.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

const excerpt = (item) => {
  const t = clean(item.contentSnippet || item.content || item.summary || '');
  if (!t || t.toLowerCase().startsWith(clean(item.title).toLowerCase().slice(0, 30))) return '';
  return t.length > 180 ? t.slice(0, 177).trimEnd() + '...' : t;
};

async function pull(src) {
  const feed = await parser.parseURL(src.url);
  return (feed.items || []).slice(0, src.limit || 10).map((i) => ({
    title: clean(i.title),
    link: i.link,
    date: new Date(i.isoDate || i.pubDate || Date.now()).toISOString(),
    excerpt: excerpt(i),
    source: src.name,
    beat: src.beat
  }));
}

(async () => {
  const stories = [];
  const status = [];
  for (const src of config.sources) {
    try {
      const items = await pull(src);
      stories.push(...items);
      status.push({ beat: src.beat, source: src.name, ok: true, count: items.length });
    } catch (e) {
      status.push({ beat: src.beat, source: src.name, ok: false, error: String(e.message || e) });
    }
  }

  let videos = [];
  if (config.youtubeChannelId) {
    try {
      const feed = await parser.parseURL(
        'https://www.youtube.com/feeds/videos.xml?channel_id=' + config.youtubeChannelId
      );
      videos = (feed.items || []).slice(0, 6).map((i) => ({
        title: clean(i.title),
        link: i.link,
        id: (i.link.match(/[?&]v=([\w-]{11})/) || [])[1] || '',
        date: new Date(i.isoDate || i.pubDate).toISOString()
      })).filter((v) => v.id);
      status.push({ beat: 'video', source: 'YouTube', ok: true, count: videos.length });
    } catch (e) {
      status.push({ beat: 'video', source: 'YouTube', ok: false, error: String(e.message || e) });
    }
  }

  const seen = new Set();
  const unique = stories
    .filter((s) => s.title && s.link && !seen.has(s.link) && seen.add(s.link))
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  // Keep the last good data for any beat that came back empty.
  let previous = { stories: [], videos: [] };
  try { previous = JSON.parse(fs.readFileSync('data/stories.json', 'utf8')); } catch (e) {}
  for (const beat of ['mike', 'mets', 'fordham']) {
    if (!unique.some((s) => s.beat === beat)) {
      unique.push(...(previous.stories || []).filter((s) => s.beat === beat));
    }
  }
  if (!videos.length && previous.videos) videos = previous.videos;

  const out = { updatedAt: new Date().toISOString(), status, stories: unique, videos };
  fs.mkdirSync('data', { recursive: true });
  fs.writeFileSync('data/stories.json', JSON.stringify(out, null, 2));
  console.log(JSON.stringify(status, null, 2));
  if (status.some((s) => !s.ok)) console.log('Some feeds failed. Check the list above.');
})();
