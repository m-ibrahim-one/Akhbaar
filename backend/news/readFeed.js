// Reads one RSS feed and turns each item into Akhbaar's story shape:
// { id, title, link, summary, image, categories, creator, publishedAt }
// Used by both the main news and the Cyber section.

const Parser = require("rss-parser");
const { cleanText, summarize } = require("./cleanText");

const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AkhbaarBot/1.0";
const MAX_STORIES = 30;              // newest stories taken from each feed
const FEED_TIMEOUT_MS = 15000;       // first try
const SLOW_FEED_TIMEOUT_MS = 35000;  // second try, for slow sites
const PAGE_TIMEOUT_MS = 8000;        // opening an article page
const PAGE_MAX_CHARS = 300000;       // the meta tags are near the top of the page
const PAGES_AT_ONCE = 4;             // article pages opened at the same time

// rss-parser only keeps the standard fields, so we ask it to also keep the
// tags where publishers put pictures and the full article HTML.
const CUSTOM_FIELDS = {
  item: [
    ["media:content", "mediaContent", { keepArray: true }],
    ["media:thumbnail", "mediaThumbnail", { keepArray: true }],
    ["content:encoded", "contentEncoded"],
    ["image", "imageTag"],             // Express Tribune: <image><img src="..."></image>
    ["description", "descriptionRaw"], // the raw teaser HTML, before rss-parser changes it
    ["dc:creator", "creator"],
  ],
};

const pageCache = new Map(); // article link -> { image, description }

function makeParser(timeout) {
  return new Parser({ timeout, headers: { "User-Agent": USER_AGENT }, customFields: CUSTOM_FIELDS });
}

const quickParser = makeParser(FEED_TIMEOUT_MS);
const patientParser = makeParser(SLOW_FEED_TIMEOUT_MS);

// ---- story details ----

// The same story can appear with different tracking codes after "?" in its
// link, so the id is the link without them (or the title if there is no link).
function storyIdFor(link, title) {
  const cleanLink = (link || "").split("?")[0].replace(/\/$/, "").toLowerCase();
  if (cleanLink) return cleanLink;
  return title.toLowerCase().replace(/[^a-z0-9]/g, "");
}

// <category> can arrive as "Pakistan" or as { _: "Pakistan", $: {...} }.
function categoriesOf(item) {
  const names = (item.categories || []).map((category) => {
    if (typeof category === "string") return category;
    return category?._ || "";
  });
  return names.filter(Boolean);
}

function cleanTitle(rawTitle, source) {
  const title = cleanText(rawTitle);
  if (source.stripTitle) return title.replace(source.stripTitle, ""); // e.g. " - Al Jazeera"
  return title;
}

// The best summary in the feed: the teaser (<description>), unless the
// publisher cut it off mid-sentence. Then the full text (<content:encoded>)
// gives complete sentences.
function summaryFromItem(item, title) {
  const teaser = summarize(item.descriptionRaw || item.contentSnippet || "", title);
  const full = item.contentEncoded ? summarize(item.contentEncoded, title) : "";
  if (!full) return teaser;
  const teaserIsCut = !teaser || teaser.endsWith("…") || teaser.length < 60;
  return teaserIsCut ? full : teaser;
}

// ---- pictures ----

// media:content and media:thumbnail are lists; returns the first one with a url.
function firstWithUrl(mediaList) {
  if (!mediaList) return null;
  return mediaList.map((media) => media.$ || {}).find((attributes) => attributes.url) || null;
}

// Express Tribune puts the picture in <image><img src="..."></image>.
function tribuneImage(item) {
  if (!item.imageTag || typeof item.imageTag !== "object") return null;
  const img = item.imageTag.img?.[0];
  return img?.$?.src || null;
}

// An <enclosure> is an attached file; use it only if it is a picture.
function enclosureImage(enclosure) {
  if (!enclosure || !enclosure.url) return null;
  const type = enclosure.type || "image/"; // no type given: assume it is a picture
  return type.startsWith("image/") ? enclosure.url : null;
}

// The first <img> inside the article HTML.
function firstImgTag(html) {
  const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  return match ? match[1] : null;
}

// Looks for a picture in the places publishers usually put one.
function imageFromItem(item) {
  const media = firstWithUrl(item.mediaContent);
  if (media && (!media.medium || media.medium === "image")) return media.url; // skip videos
  const thumbnail = firstWithUrl(item.mediaThumbnail);
  if (thumbnail) return thumbnail.url.replace(/\/standard\/\d+\//, "/standard/800/"); // BBC: ask for a bigger size
  const tribune = tribuneImage(item);
  if (tribune) return tribune;
  const enclosure = enclosureImage(item.enclosure);
  if (enclosure) return enclosure;
  return firstImgTag(item.contentEncoded || item.content || "");
}

// ---- article pages (last resort) ----

// Reads <meta property="og:image" content="..."> from a page. The two
// attributes can come in either order, so both orders are tried.
function readMetaTag(html, name) {
  const nameFirst = new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]+content=["']([^"']*)["']`, "i");
  const contentFirst = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${name}["']`, "i");
  const match = html.match(nameFirst) || html.match(contentFirst);
  return match ? match[1] : "";
}

// Opens the article page and reads its picture and description meta tags.
async function readArticlePage(link) {
  if (pageCache.has(link)) return pageCache.get(link);
  const page = { image: null, description: "" };
  try {
    const response = await fetch(link, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(PAGE_TIMEOUT_MS),
    });
    const html = (await response.text()).slice(0, PAGE_MAX_CHARS);
    page.image = readMetaTag(html, "og:image") || null;
    page.description = summarize(readMetaTag(html, "og:description") || readMetaTag(html, "description"));
  } catch {
    // page unreachable: the card shows a placeholder and no summary
  }
  if (page.image || page.description) pageCache.set(link, page); // only remember successes, so failures are tried again
  return page;
}

// Runs a job on every item in the list, a few at a time, so we don't
// overload anyone's server.
async function runFewAtATime(list, howMany, job) {
  let next = 0;
  async function worker() {
    while (next < list.length) {
      const item = list[next];
      next += 1;
      await job(item);
    }
  }
  const workers = Array.from({ length: howMany }, worker);
  await Promise.all(workers);
}

// Fills in missing pictures and summaries from the article pages.
async function fillFromArticlePages(stories) {
  const incomplete = stories.filter((story) => !story.image || !story.summary);
  await runFewAtATime(incomplete, PAGES_AT_ONCE, async (story) => {
    const page = await readArticlePage(story.link);
    story.image = story.image || page.image;
    story.summary = story.summary || page.description;
  });
}

// ---- reading a feed ----

// Downloads the feed. Tries once normally, once more with a longer wait,
// then the backup address if the source has one. Returns { feed, via }.
async function downloadFeed(source) {
  const attempts = [
    { parser: quickParser, url: source.url },
    { parser: patientParser, url: source.url },
    { parser: patientParser, url: source.fallback },
  ];
  const errors = [];
  for (const attempt of attempts) {
    if (!attempt.url) continue; // most sources have no backup address
    try {
      const feed = await attempt.parser.parseURL(attempt.url);
      const via = attempt.url === source.fallback ? "fallback" : "direct";
      return { feed, via };
    } catch (err) {
      errors.push(err.message);
    }
  }
  throw new Error(errors.join(" / "));
}

// Reuses the summary from the last refresh, so it isn't worked out again.
// Backup feeds (Google News) only repeat the headline, so they have no summary.
function summaryFor(item, title, via, previous) {
  if (previous.summary) return previous.summary;
  if (via === "fallback") return "";
  return summaryFromItem(item, title);
}

// Turns one feed item into a story. "previous" is the same story from the
// last refresh, if there was one.
function toStory(item, source, via, previousStories) {
  const title = cleanTitle(item.title, source);
  const id = storyIdFor(item.link, title);
  const previous = previousStories.get(id) || {};
  return {
    id,
    title,
    link: item.link,
    summary: summaryFor(item, title, via, previous),
    image: previous.image || imageFromItem(item),
    categories: categoriesOf(item),
    creator: typeof item.creator === "string" ? item.creator : "",
    publishedAt: new Date(item.isoDate || item.pubDate || Date.now()).toISOString(),
  };
}

// Reads a feed and returns { stories, via, total }: the newest 30 stories,
// whether the backup address was used, and how many items the feed had.
async function readFeed(source, previousStories) {
  const { feed, via } = await downloadFeed(source);
  const items = feed.items.slice(0, MAX_STORIES).filter((item) => item.title && item.link);
  const stories = items.map((item) => toStory(item, source, via, previousStories));
  // Backup links point at Google News, not the real article, so only direct feeds are filled.
  if (via === "direct") await fillFromArticlePages(stories);
  return { stories, via, total: feed.items.length };
}

module.exports = { readFeed, USER_AGENT };
