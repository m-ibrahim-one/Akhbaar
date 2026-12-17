// Reads any RSS feed and turns each item into Akhbaar's story shape.
// Used by both the main news and the Cyber section.

const Parser = require("rss-parser");
const { cleanText, summarize } = require("./clean");

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AkhbaarBot/1.0";

// rss-parser only keeps standard fields by default, so we ask it to keep the
// extra tags where publishers put images and full article HTML.
const customFields = {
  item: [
    ["media:content", "mediaContent", { keepArray: true }],
    ["media:thumbnail", "mediaThumbnail", { keepArray: true }],
    ["content:encoded", "contentEncoded"],
    ["image", "imageTag"],             // Express Tribune: <image><img src="..."></image>
    ["description", "descriptionRaw"], // the raw teaser HTML, before rss-parser touches it
    ["dc:creator", "creator"],
  ],
};
const quick = new Parser({ timeout: Number(process.env.FEED_TIMEOUT_MS) || 15000, headers: { "User-Agent": UA }, customFields });
const patient = new Parser({ timeout: (Number(process.env.FEED_TIMEOUT_MS) || 15000) * 2.3, headers: { "User-Agent": UA }, customFields });

// Same story, different URL tracking params -> same key
const keyFor = (link, title) =>
  (link || "").split("?")[0].replace(/\/$/, "").toLowerCase() || title.toLowerCase().replace(/[^a-z0-9]/g, "");

// <category> can arrive as "Pakistan" or as { _: "Pakistan", $: {...} }
const categories = (item) => (item.categories || []).map((c) => (typeof c === "string" ? c : c?._ || "")).filter(Boolean);

// Look for an image in the places publishers usually put one.
function imageFromItem(item) {
  const attr = (arr) => arr && arr.map((m) => m.$ || {}).find((a) => a.url);
  const media = attr(item.mediaContent);
  if (media && (!media.medium || media.medium === "image")) return media.url;
  const thumb = attr(item.mediaThumbnail);
  if (thumb) return thumb.url.replace(/\/standard\/\d+\//, "/standard/800/"); // BBC: ask for a bigger size
  const tribune = item.imageTag && typeof item.imageTag === "object" && item.imageTag.img?.[0]?.$?.src;
  if (tribune) return tribune;
  if (item.enclosure?.url && /^image\//.test(item.enclosure.type || "image/")) return item.enclosure.url;
  const m = (item.contentEncoded || item.content || "").match(/<img[^>]+src=["']([^"']+)["']/i);
  return m ? m[1] : null;
}

// Best summary from the feed: the teaser (<description>) unless the publisher
// cut it off mid-sentence, in which case the full text (<content:encoded>)
// gives us complete sentences.
function pickSummary(item, title) {
  const teaser = summarize(item.descriptionRaw || item.contentSnippet || "", title);
  const full = item.contentEncoded ? summarize(item.contentEncoded, title) : "";
  if (full && (!teaser || /…$/.test(teaser) || teaser.length < 60)) return full;
  return teaser || full;
}

// Last resort: open the article page and read its og:image / og:description tags.
const metaCache = new Map();
async function pageMeta(link) {
  if (metaCache.has(link)) return metaCache.get(link);
  const meta = { image: null, description: "" };
  try {
    const res = await fetch(link, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(8000) });
    const html = (await res.text()).slice(0, 300000);
    const tag = (prop) =>
      (html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']*)["']`, "i")) ||
       html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${prop}["']`, "i")) || [])[1];
    meta.image = tag("og:image") || null;
    meta.description = summarize(tag("og:description") || tag("description") || "");
  } catch { /* page unreachable: card shows a placeholder and no summary */ }
  if (meta.image || meta.description) metaCache.set(link, meta); // remember hits only, so failures are retried
  return meta;
}

// Run async jobs a few at a time so we don't hammer anyone's server.
async function pool(list, size, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: size }, async () => { while (i < list.length) await fn(list[i++]); }));
}

// Download + parse a feed. Try once normally, once more with a longer wait,
// then the fallback URL if the source has one. Returns { feed, via }.
async function download(src) {
  const errors = [];
  for (const [p, url] of [[quick, src.url], [patient, src.url], [patient, src.fallback]]) {
    if (!url) continue;
    try {
      return { feed: await p.parseURL(url), via: url === src.fallback ? "fallback" : "direct" };
    } catch (e) { errors.push(e.message); }
  }
  throw new Error(errors.join(" / "));
}

// Read a feed and return normalized stories (newest 30).
// `existing` lets us reuse summaries/images we already worked out last time.
async function readFeed(src, existing = new Map()) {
  const { feed, via } = await download(src);
  const out = [];
  for (const item of feed.items.slice(0, 30)) {
    if (!item.title || !item.link) continue;
    let title = cleanText(item.title);
    if (src.stripTitle) title = title.replace(src.stripTitle, "");
    const id = keyFor(item.link, title);
    const prev = existing.get(id);
    out.push({
      id, title, link: item.link,
      // fallback feeds (Google News) only carry the headline again, not a summary
      summary: prev?.summary || (via === "fallback" ? "" : pickSummary(item, title)),
      image: prev?.image || imageFromItem(item),
      source: src.id,
      categories: categories(item),
      creator: typeof item.creator === "string" ? item.creator : "",
      via,
      publishedAt: new Date(item.isoDate || item.pubDate || Date.now()).toISOString(),
    });
  }
  // Fill missing images/summaries from the article page (not for fallback
  // links: those point at Google News, not the real article).
  if (via === "direct") {
    await pool(out.filter((s) => !s.image || !s.summary), 4, async (s) => {
      const m = await pageMeta(s.link);
      s.image = s.image || m.image;
      s.summary = s.summary || m.description;
    });
  }
  return { stories: out, via, total: feed.items.length };
}

module.exports = { readFeed, UA, pool };
