// Minimal RSS/Atom reader. Returns headlines only (title, link, date, source). No article text is kept.
const decode = (s) => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#x27;/g, "'").trim();
const tag = (block, name) => { const m = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i')); return m ? decode(m[1]) : ''; };
const link = (block) => {
  const a = block.match(/<link[^>]*href="([^"]+)"/i); if (a) return a[1];
  const l = block.match(/<link[^>]*>([\s\S]*?)<\/link>/i); return l ? decode(l[1]) : '';
};
export function parseFeed(xml, sourceName = '') {
  const items = [];
  const blocks = [...String(xml).matchAll(/<item[\s>][\s\S]*?<\/item>/gi), ...String(xml).matchAll(/<entry[\s>][\s\S]*?<\/entry>/gi)].map((m) => m[0]);
  for (const b of blocks) {
    const title = tag(b, 'title');
    const url = link(b);
    const when = tag(b, 'pubDate') || tag(b, 'updated') || tag(b, 'published');
    const date = when ? new Date(when) : null;
    if (!title || !url || !date || isNaN(date)) continue;
    items.push({ title, url, date: date.toISOString().slice(0, 10), source: sourceName });
  }
  return items;
}
