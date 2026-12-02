// Pulls headlines, links, short teasers and thumbnails. Never stores article text.
const fs = require('fs');
const Parser = require('rss-parser');
const config = JSON.parse(fs.readFileSync('config.json', 'utf8'));
const UA = 'Mozilla/5.0 (compatible; MikePumaSiteBot/1.0)';
const parser = new Parser({
  timeout: 15000,
  headers: { 'User-Agent': UA },
  customFields: { item: [['media:content', 'mediaContent'], ['media:thumbnail', 'mediaThumb']] }
});
const KEEP = { mike: 500, giants: 300, fordham: 300 };

const clean = (s = '') =>
  s.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

const excerpt = (item) => {
  const t = clean(item.contentSnippet || item.content || item.summary || '');
  if (!t || t.toLowerCase().startsWith(clean(item.title).toLowerCase().slice(0, 30))) return '';
  return t.length > 180 ? t.slice(0, 177).trimEnd() + '...' : t;
};

const pickUrl = (x) => {
  if (!x) return '';
  const o = Array.isArray(x) ? x[0] : x;
  return (o && o.$ && o.$.url) || '';
};

const feedImage = (i) => {
  let u = pickUrl(i.mediaContent) || pickUrl(i.mediaThumb);
  if (!u && i.enclosure && /image/.test(i.enclosure.type || '')) u = i.enclosure.url;
  if (!u) {
    const m = String(i['content:encoded'] || i.content || '').match(/<img[^>]+src=["']([^"']+)["']/i);
    if (m) u = m[1];
  }
  return /^https?:\/\//.test(u) ? u : '';
};

async function ogImage(url) {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: ctrl.signal, redirect: 'follow' });
    clearTimeout(t);
    const html = (await r.text()).slice(0, 200000);
    const m = html.match(/<meta[^>]+property=["']og:image["'][^>]*content=["']([^"']+)["']/i) ||
              html.match(/<meta[^>]+content=["']([^"']+)["'][^>]*property=["']og:image["']/i);
    return m ? m[1].replace(/&amp;/g, '&') : '';
  } catch (e) { return ''; }
}

async function pull(src) {
  const feed = await parser.parseURL(src.url);
  return (feed.items || []).slice(0, src.limit || 10).map((i) => ({
    title: clean(i.title),
    link: i.link,
    date: new Date(i.isoDate || i.pubDate || Date.now()).toISOString(),
    excerpt: excerpt(i),
    image: feedImage(i),
    source: src.name,
    beat: src.beat
  }));
}

(async () => {
  let previous = { stories: [], videos: [] };
  try { previous = JSON.parse(fs.readFileSync('data/stories.json', 'utf8')); } catch (e) {}

  const fresh = [];
  const status = [];
  for (const src of config.sources) {
    try {
      const items = await pull(src);
      fresh.push(...items);
      status.push({ beat: src.beat, source: src.name, ok: true, count: items.length });
    } catch (e) {
      status.push({ beat: src.beat, source: src.name, ok: false, error: String(e.message || e) });
    }
  }

  // Merge new with saved archive. Keep images we already found.
  const map = new Map();
  // Only keep saved stories whose beat and source are still in config.
  const allowed = new Set(config.sources.map((x) => x.beat + '|' + x.name));
  for (const s of previous.stories || []) if (allowed.has(s.beat + '|' + s.source)) map.set(s.link, s);
  for (const s of fresh) {
    const old = map.get(s.link);
    map.set(s.link, { ...s, image: s.image || (old && old.image) || '' });
  }

  // Look up preview images for a few stories that have none.
  let budget = 15;
  const sorted0 = [...map.values()].sort((a, b) => new Date(b.date) - new Date(a.date));
  for (const s of sorted0) {
    if (budget <= 0) break;
    if (s.image || s.source === 'Google News' || s.noImage) continue;
    const img = await ogImage(s.link);
    s.image = img;
    if (!img) s.noImage = true;
    budget--;
  }

  const all = [];
  for (const beat of Object.keys(KEEP)) {
    all.push(...sorted0.filter((s) => s.beat === beat).slice(0, KEEP[beat]));
  }
  all.sort((a, b) => new Date(b.date) - new Date(a.date));

  let videos = previous.videos || [];
  if (config.youtubeChannelId) {
    try {
      const feed = await parser.parseURL(
        'https://www.youtube.com/feeds/videos.xml?channel_id=' + config.youtubeChannelId
      );
      const v = (feed.items || []).slice(0, 6).map((i) => ({
        title: clean(i.title),
        link: i.link,
        id: (i.link.match(/[?&]v=([\w-]{11})/) || [])[1] || '',
        date: new Date(i.isoDate || i.pubDate).toISOString()
      })).filter((x) => x.id);
      if (v.length) videos = v;
      status.push({ beat: 'video', source: 'YouTube', ok: true, count: v.length });
    } catch (e) {
      status.push({ beat: 'video', source: 'YouTube', ok: false, error: String(e.message || e) });
    }
  }

  const out = { updatedAt: new Date().toISOString(), status, stories: all, videos };
  fs.mkdirSync('data', { recursive: true });
  fs.writeFileSync('data/stories.json', JSON.stringify(out, null, 1));
  console.log(JSON.stringify(status, null, 2));
  console.log('Stories saved', all.length);
})();
