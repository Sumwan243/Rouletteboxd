// Vercel serverless function: GET /api/letterboxd?user=<username>
// Reads a user's PUBLIC watchlist and diary pages and returns them as JSON.
// No login, no private data. If Letterboxd changes their markup or blocks
// the request, this returns a clear error and the app falls back to upload.

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const MAX_PAGES = 60;   // safety cap (watchlist 28/page, diary 50/page)
const BATCH = 4;        // pages fetched in parallel

const decode = (s) => String(s || '')
  .replace(/&amp;/g, '&').replace(/&#039;|&#x27;|&apos;/g, "'").replace(/&quot;/g, '"')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));

async function getPage(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept': 'text/html', 'Accept-Language': 'en' }, redirect: 'follow' });
  return { status: res.status, html: res.status === 200 ? await res.text() : '' };
}

// ---- parsers -------------------------------------------------------------
function attr(tag, name) {
  const m = tag.match(new RegExp('\\b' + name + '="([^"]*)"'));
  return m ? decode(m[1]) : '';
}

function parseWatchlist(html) {
  const out = [];
  const tags = html.match(/<(?:div|li)[^>]*\bdata-(?:film-name|item-name)="[^"]*"[^>]*>/g) || [];
  for (const tag of tags) {
    let title = attr(tag, 'data-film-name'), year = attr(tag, 'data-film-release-year');
    if (!title) {
      const full = attr(tag, 'data-item-name');            // "Title (2020)"
      const m = full.match(/^(.*?)\s*\((\d{4})\)\s*$/);
      title = m ? m[1] : full; year = m ? m[2] : '';
    }
    const link = attr(tag, 'data-target-link') || attr(tag, 'data-item-link') || attr(tag, 'data-film-link');
    if (title) out.push({ title, year, url: link ? 'https://letterboxd.com' + link : '' });
  }
  return out;
}

function parseDiary(html) {
  const out = [];
  const rows = html.split(/<tr[^>]*class="[^"]*diary-entry-row/).slice(1);
  for (const row of rows) {
    const cell = row.split('</tr>')[0];
    const head = cell.match(/<h[23][^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/);
    if (!head) continue;
    const date = cell.match(/\/diary\/for\/(\d{4})\/(\d{2})\/(\d{2})\//);
    const year = (cell.match(/class="[^"]*td-released[^"]*"[^>]*>\s*(?:<span>)?\s*(\d{4})/) || cell.match(/data-film-release-year="(\d{4})"/) || [])[1] || '';
    const rated = cell.match(/\brated-(\d+)\b/);
    const rewatch = /td-rewatch/.test(cell) && !/td-rewatch[^"]*icon-status-off/.test(cell);
    out.push({
      title: decode(head[2]).trim(),
      year,
      url: head[1].startsWith('http') ? head[1] : 'https://letterboxd.com' + head[1],
      rating: rated ? parseInt(rated[1], 10) / 2 : 0,
      watchedDate: date ? `${date[1]}-${date[2]}-${date[3]}` : '',
      rewatch,
    });
  }
  return out;
}

// ---- paging --------------------------------------------------------------
async function crawl(base, parse) {
  const all = [];
  for (let start = 1; start <= MAX_PAGES; start += BATCH) {
    const pages = await Promise.all(
      Array.from({ length: BATCH }, (_, i) => getPage(`${base}/page/${start + i}/`))
    );
    let sawEmpty = false;
    for (const p of pages) {
      if (p.status === 404 && start === 1 && all.length === 0) return { status: 404, items: [] };
      if (p.status === 403 || p.status === 429) return { status: p.status, items: all };
      const items = p.status === 200 ? parse(p.html) : [];
      if (!items.length) sawEmpty = true;
      all.push(...items);
    }
    if (sawEmpty) break;
  }
  return { status: 200, items: all };
}


// ---- RSS (diary + ratings, most recent ~50) -------------------------------
function tagText(xml, name) {
  const m = xml.match(new RegExp('<' + name + '[^>]*>\\s*(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?\\s*</' + name + '>'));
  return m ? decode(m[1]).trim() : '';
}
function parseRss(xml) {
  const out = [];
  for (const item of xml.split('<item>').slice(1)) {
    const title = tagText(item, 'letterboxd:filmTitle');
    if (!title) continue; // list entries / non-film items
    out.push({
      title,
      year: tagText(item, 'letterboxd:filmYear'),
      url: tagText(item, 'link'),
      rating: parseFloat(tagText(item, 'letterboxd:memberRating')) || 0,
      watchedDate: tagText(item, 'letterboxd:watchedDate'),
      rewatch: /^yes$/i.test(tagText(item, 'letterboxd:rewatch')),
      tmdbId: tagText(item, 'tmdb:movieId'),
    });
  }
  return out;
}
async function fetchRss(base) {
  try {
    const r = await fetch(base + '/rss/', { headers: { 'User-Agent': UA, 'Accept': 'application/rss+xml,text/xml' } });
    return r.status === 200 ? { status: 200, items: parseRss(await r.text()) } : { status: r.status, items: [] };
  } catch (e) { return { status: 0, items: [] }; }
}
const dKey = (d) => (d.title || '').toLowerCase().replace(/[^a-z0-9]/g, '') + '|' + (d.watchedDate || '');
function mergeDiary(rss, scraped) {
  const seen = new Set(rss.map(dKey));
  const byKey = {};
  rss.forEach((d) => { byKey[dKey(d)] = d; });
  scraped.forEach((d) => {
    const k = dKey(d);
    if (!seen.has(k)) { seen.add(k); rss.push(d); }
  });
  return rss;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
  const user = String(req.query.user || '').trim().replace(/^@/, '');
  if (!/^[A-Za-z0-9_]{2,40}$/.test(user)) return res.status(400).json({ error: 'bad_username' });

  try {
    const base = `https://letterboxd.com/${encodeURIComponent(user)}`;
    const [wl, dr, rs] = await Promise.all([
      crawl(`${base}/watchlist`, parseWatchlist),
      crawl(`${base}/films/diary`, parseDiary),
      fetchRss(base),
    ]);

    if (wl.status === 404 && dr.status === 404 && rs.status === 404) return res.status(404).json({ error: 'not_found' });
    const diary = mergeDiary(rs.items, dr.items); // RSS first (stable), scrape fills older history
    const blocked = [wl.status, dr.status, rs.status].some((s) => s === 403 || s === 429);
    if (!wl.items.length && !diary.length) return res.status(blocked ? 502 : 200).json({ error: blocked ? 'blocked' : 'empty', watchlist: [], diary: [] });

    // `partial` tells the app something was missing (e.g. watchlist blocked) without failing outright.
    res.status(200).json({ watchlist: wl.items, diary, partial: blocked || !wl.items.length });
  } catch (e) {
    res.status(502).json({ error: 'fetch_failed' });
  }
};
