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

const router = express.Router();

function newestFirst(a, b) {
  return new Date(b.publishedAt) - new Date(a.publishedAt);
}

router.get("/news", (req, res) => {
  const { region, source, q } = req.query;
  let list = store.getNewsStories();
  // Pakistan and World go by the outlet's country; Tech goes by the story.
  if (region === "Pakistan" || region === "World") {
    list = list.filter((story) => SOURCE_BY_ID[story.source].region === region);
  } else if (region && region !== "All") {
    list = list.filter((story) => story.region === region);
  }
  if (source) {
    const wanted = new Set(String(source).split(","));
    list = list.filter((story) => wanted.has(story.source));
  }
  if (q) {
    const searchText = String(q).toLowerCase();
    list = list.filter((story) => (story.title + " " + story.summary).toLowerCase().includes(searchText));
  }
  list.sort(newestFirst);
  const { lastRefresh, nextRefresh } = store.getRefreshTimes();
  res.json({ lastRefresh, nextRefresh, total: list.length, items: list.slice(0, 150) });
});

router.get("/cyber", (req, res) => {
  const { region, tag } = req.query;
  let list = store.getCyberStories();
  if (region) list = list.filter((story) => story.region === region);
  if (tag) list = list.filter((story) => story.tags.includes(String(tag)));
  list.sort(newestFirst);
  const { lastRefresh } = store.getRefreshTimes();
  res.json({ lastRefresh, total: list.length, items: list.slice(0, 200) });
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
