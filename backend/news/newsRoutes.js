// The news API. The page calls these to get stories (no login needed):
//   GET /api/news?region=Pakistan|World|Tech&source=dawn,bbc&q=word
//   GET /api/cyber?region=Pakistan|World&tag=phishing
//   GET /api/sources   every source and whether its last fetch worked
//   GET /api/health    a quick "is the server alive?" check

const express = require("express");
const { NEWS, CYBER } = require("./sources");
const store = require("./newsStore");

const ALL_SOURCES = [...NEWS, ...CYBER];
const SOURCE_BY_ID = Object.fromEntries(ALL_SOURCES.map((source) => [source.id, source]));

const MAX_NEWS = 150;  // stories sent in one answer
const MAX_CYBER = 200;

function newestFirst(a, b) {
  return new Date(b.publishedAt) - new Date(a.publishedAt);
}

// Pakistan and World go by the outlet's country (Dawn = Pakistan, BBC = World).
// Tech goes by the story's topic.
function matchesRegion(story, region) {
  if (!region || region === "All") return true;
  if (region === "Pakistan" || region === "World") {
    return SOURCE_BY_ID[story.source].region === region;
  }
  return story.region === region;
}

// "dawn,bbc" -> only stories from Dawn and BBC. No list means every outlet.
function matchesOutlets(story, outletList) {
  if (!outletList) return true;
  return String(outletList).split(",").includes(story.source);
}

function matchesSearch(story, searchText) {
  if (!searchText) return true;
  const text = (story.title + " " + story.summary).toLowerCase();
  return text.includes(String(searchText).toLowerCase());
}

const router = express.Router();

router.get("/news", (req, res) => {
  const { region, source, q } = req.query;
  const list = store.getNewsStories().filter((story) => {
    if (!matchesRegion(story, region)) return false;
    if (!matchesOutlets(story, source)) return false;
    if (!matchesSearch(story, q)) return false;
    return true;
  });
  list.sort(newestFirst);
  const { lastRefresh, nextRefresh } = store.getRefreshTimes();
  res.json({ lastRefresh, nextRefresh, total: list.length, items: list.slice(0, MAX_NEWS) });
});

router.get("/cyber", (req, res) => {
  const { region, tag } = req.query;
  let list = store.getCyberStories();
  if (region) list = list.filter((story) => story.region === region);
  if (tag) list = list.filter((story) => story.tags.includes(String(tag)));
  list.sort(newestFirst);
  const { lastRefresh } = store.getRefreshTimes();
  res.json({ lastRefresh, total: list.length, items: list.slice(0, MAX_CYBER) });
});

router.get("/sources", (req, res) => {
  // stripTitle is a regular expression used only inside the server, so it is left out
  const list = ALL_SOURCES.map(({ stripTitle, ...source }) => {
    const status = store.getSourceStatus(source.id) || { ok: null }; // null = not fetched yet
    return { ...source, ...status };
  });
  res.json(list);
});

router.get("/health", (req, res) => {
  res.json({
    ok: true,
    news: store.getNewsStories().length,
    cyber: store.getCyberStories().length,
    lastRefresh: store.getRefreshTimes().lastRefresh,
    uptime: Math.round(process.uptime()),
  });
});

module.exports = router;
