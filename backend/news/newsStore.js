// Keeps all news and cyber stories in memory and refreshes them from the RSS
// feeds every 25 minutes. The routes (newsRoutes.js) and the image proxy
// (imageProxy.js) read the stories from here.

const { NEWS, CYBER } = require("./sources");
const { readFeed } = require("./readFeed");
const { readCyberFeed } = require("./readCyberFeed");

const REFRESH_MS = 25 * 60 * 1000;                  // read every feed again every 25 minutes
const NEWS_MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;    // news older than 3 days is dropped
const CYBER_MAX_AGE_MS = 45 * 24 * 60 * 60 * 1000;  // cyber sites post less often, so their stories are kept longer

// Words that make a news story a Tech story.
const TECH = /\b(tech|telecom|pta|apple|iphone|android|samsung|google|ai|chatgpt|openai|nvidia|cyber|hack|startup|app|5g|crypto|software)\b/i;

const newsStories = new Map();  // story id -> news story
const cyberStories = new Map(); // story id -> cyber story
const sourceStatus = {};        // source id -> { ok, count, error, via, fetchedAt }
let lastRefresh = null;
let nextRefresh = null;

// Which tab a news story belongs to. Pakistan and World come from the OUTLET
// (see sources.js). Tech goes by the story itself, so a Dawn tech story is in
// both Pakistan and Tech.
function regionFor(source, story) {
  if (TECH.test(story.title)) return "Tech";
  if (story.categories.some((category) => /tech|telecom|science/i.test(category))) return "Tech";
  return source.region;
}

// Remember how each source did, for the sources table on the page.
function markOk(source, count, via = "direct") {
  sourceStatus[source.id] = { ok: true, count, via, fetchedAt: new Date().toISOString() };
}

function markFailed(source, err) {
  sourceStatus[source.id] = { ok: false, error: err.message, fetchedAt: new Date().toISOString() };
  console.warn(`[${source.kind}] ${source.name} (${source.id}) failed: ${err.message}`);
}

// Read one news feed and add its stories to the store.
async function refreshNews(source) {
  try {
    const { stories, via, total } = await readFeed(source, newsStories);
    for (const story of stories) {
      newsStories.set(story.id, {
        id: story.id,
        title: story.title,
        link: story.link,
        summary: story.summary,
        image: story.image,
        source: source.id,
        region: regionFor(source, story),
        category: story.categories[0] || source.region,
        via,
        publishedAt: story.publishedAt,
      });
    }
    markOk(source, total, via);
  } catch (err) {
    markFailed(source, err); // one broken feed must not stop the others
  }
}

// Read one cyber feed and replace that source's old stories with the fresh list.
async function refreshCyber(source) {
  try {
    const { items, total } = await readCyberFeed(source, cyberStories);
    for (const [id, story] of cyberStories) {
      if (story.source === source.id) cyberStories.delete(id);
    }
    for (const story of items) cyberStories.set(story.id, story);
    markOk(source, total);
  } catch (err) {
    markFailed(source, err);
  }
}

// Delete stories older than maxAgeMs from a store.
function removeOldStories(store, maxAgeMs, now) {
  for (const [id, story] of store) {
    if (now - new Date(story.publishedAt) > maxAgeMs) store.delete(id);
  }
}

// One refresh cycle: read all feeds at the same time, then drop old stories.
async function refreshAll() {
  const startedAt = Date.now();
  await Promise.all([...NEWS.map(refreshNews), ...CYBER.map(refreshCyber)]);
  removeOldStories(newsStories, NEWS_MAX_AGE_MS, startedAt);
  removeOldStories(cyberStories, CYBER_MAX_AGE_MS, startedAt);
  lastRefresh = new Date().toISOString();
  nextRefresh = new Date(Date.now() + REFRESH_MS).toISOString();
  console.log(`[refresh] ${newsStories.size} news + ${cyberStories.size} cyber items in ${Date.now() - startedAt} ms`);
}

// Called once when the server starts.
async function startRefreshing() {
  await refreshAll();
  setInterval(refreshAll, REFRESH_MS);
}

function getNewsStories() {
  return [...newsStories.values()];
}

function getCyberStories() {
  return [...cyberStories.values()];
}

function getSourceStatus(sourceId) {
  return sourceStatus[sourceId];
}

function getRefreshTimes() {
  return { lastRefresh, nextRefresh };
}

// true if this picture link belongs to one of our stories (used by imageProxy.js)
function isStoredImage(url) {
  const allStories = [...getNewsStories(), ...getCyberStories()];
  return allStories.some((story) => story.image === url);
}

module.exports = {
  startRefreshing,
  getNewsStories,
  getCyberStories,
  getSourceStatus,
  getRefreshTimes,
  isStoredImage,
};
