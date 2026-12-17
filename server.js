// Akhbaar — news aggregator server
// Reads news + cyber sources on a schedule, keeps the results in memory, and
// serves them to the frontend as JSON. Also proxies thumbnails.
// The Community tab (accounts + posts) is stored in MongoDB: see routes/.

require("./env"); // loads .env (API keys) into process.env
const express = require("express");
const cookieParser = require("cookie-parser");
const { connectDB } = require("./db");
const authRoutes = require("./routes/auth");
const postRoutes = require("./routes/posts");
const { notFound, errorHandler } = require("./middleware/errors");
const { NEWS, CYBER } = require(process.env.SOURCES_FILE || "./sources");
const { readFeed, UA } = require("./feeds");
const { collect, EVERY } = require("./cyber");

const PORT = process.env.PORT || 3000;
const REFRESH_MS = 25 * 60 * 1000;          // the main cycle: every 25 minutes
const MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000; // news older than 3 days is dropped
const CYBER_MAX_AGE_MS = 45 * 24 * 60 * 60 * 1000; // cyber items are kept longer (advisories, KEV)

// ---- in-memory stores ---------------------------------------------------------
const news = new Map();    // story id -> story
const cyber = new Map();   // item id -> cyber item
const status = {};         // source id -> { ok, count, error, via, fetchedAt }
const lastRun = {};        // source id -> time it was last fetched (for slower sources)
let lastRefresh = null, nextRefresh = null;

// Which tab a news story belongs to. Pakistan / World come from the OUTLET
// (see sources.js); "Tech" is per story, so a Dawn tech story is in both
// Pakistan and Tech.
const TECH = /\b(tech|telecom|pta|apple|iphone|android|samsung|google|ai|chatgpt|openai|nvidia|cyber|hack|startup|app|5g|crypto|software)\b/i;
const regionFor = (src, s) => (TECH.test(s.title) || s.categories.some((c) => /tech|telecom|science/i.test(c)) ? "Tech" : src.region);

const ok = (src, count, via = "direct") => (status[src.id] = { ok: true, count, via, fetchedAt: new Date().toISOString() });
const fail = (src, err) => {
  status[src.id] = { ok: false, error: err.message, fetchedAt: new Date().toISOString() };
  console.warn(`[${src.kind}] ${src.name} (${src.id}) failed: ${err.message}`);
};

// ---- main news ------------------------------------------------------------------
async function refreshNews(src) {
  try {
    const { stories, via, total } = await readFeed(src, news);
    for (const s of stories) {
      news.set(s.id, {
        id: s.id, title: s.title, link: s.link, summary: s.summary, image: s.image,
        source: src.id, region: regionFor(src, s), category: s.categories[0] || src.region,
        via, publishedAt: s.publishedAt,
      });
    }
    ok(src, total, via);
  } catch (err) { fail(src, err); }
}

// ---- cyber section ----------------------------------------------------------------
async function refreshCyber(src, force) {
  const due = (Date.now() - (lastRun[src.id] || 0)) >= EVERY[src.type] * 60 * 1000 - 5000;
  if (!force && !due) return; // slower sources (ransomware.live, KEV) skip some cycles
  lastRun[src.id] = Date.now();
  try {
    const { items, total } = await collect(src, cyber);
    // replace this source's old items with the fresh list
    for (const [k, v] of cyber) if (v.source === src.id) cyber.delete(k);
    for (const it of items) cyber.set(it.id, it);
    ok(src, total);
  } catch (err) { fail(src, err); }
}

// ---- one refresh cycle -------------------------------------------------------------
async function refreshAll(force = false) {
  const t = Date.now();
  await Promise.all([...NEWS.map(refreshNews), ...CYBER.map((s) => refreshCyber(s, force))]);
  for (const [k, s] of news) if (t - new Date(s.publishedAt) > MAX_AGE_MS) news.delete(k);
  for (const [k, s] of cyber) if (t - new Date(s.publishedAt) > CYBER_MAX_AGE_MS) cyber.delete(k);
  lastRefresh = new Date().toISOString();
  nextRefresh = new Date(Date.now() + REFRESH_MS).toISOString();
  console.log(`[refresh] ${news.size} news + ${cyber.size} cyber items in ${Date.now() - t} ms`);
}

// ---- API ------------------------------------------------------------------------------
const app = express();
app.use(express.static("public"));
app.use(express.json({ limit: "20kb" })); // reads JSON request bodies (sign up, posts)
app.use(cookieParser());                  // reads the login cookie

// ---- Community: accounts and posts (MongoDB) ----
app.use("/api/auth", authRoutes);
app.use("/api/posts", postRoutes);
const newest = (a, b) => new Date(b.publishedAt) - new Date(a.publishedAt);
const allSources = [...NEWS, ...CYBER];
const srcById = Object.fromEntries(allSources.map((s) => [s.id, s]));

// GET /api/news?region=Pakistan|World|Tech&source=dawn,bbc&q=word
app.get("/api/news", (req, res) => {
  const { region, source, q } = req.query;
  let list = [...news.values()];
  if (region === "Pakistan" || region === "World") list = list.filter((s) => srcById[s.source].region === region);
  else if (region && region !== "All") list = list.filter((s) => s.region === region);
  if (source) { const set = new Set(String(source).split(",")); list = list.filter((s) => set.has(s.source)); }
  if (q) { const n = String(q).toLowerCase(); list = list.filter((s) => (s.title + " " + s.summary).toLowerCase().includes(n)); }
  list.sort(newest);
  res.json({ lastRefresh, nextRefresh, total: list.length, items: list.slice(0, 150) });
});

// GET /api/cyber?region=Pakistan|World&tag=phishing
app.get("/api/cyber", (req, res) => {
  const { region, tag } = req.query;
  let list = [...cyber.values()];
  if (region) list = list.filter((s) => s.region === region);
  if (tag) list = list.filter((s) => s.tags.includes(String(tag)));
  list.sort(newest);
  res.json({
    lastRefresh, total: list.length, items: list.slice(0, 200),
    ransomwareConfigured: Boolean(process.env.RANSOMWARE_LIVE_KEY),
  });
});

app.get("/api/sources", (req, res) => {
  res.json(allSources.map(({ stripTitle, ...s }) => ({ ...s, ...(status[s.id] || { ok: null }) })));
});

app.get("/api/health", (req, res) => {
  res.json({ ok: true, news: news.size, cyber: cyber.size, lastRefresh, uptime: Math.round(process.uptime()) });
});

// ---- image proxy ---------------------------------------------------------------------
// The browser loads every thumbnail from OUR server (/img?u=...), and the server
// fetches it from the publisher. That gets around hotlink blocking and mixed
// http/https content, and lets us cache. It only proxies image URLs that came
// from the feeds, so nobody can use it to make our server fetch arbitrary
// addresses (an SSRF hole).
const imgCache = new Map(); // url -> { type, buf }, oldest first
const IMG_CACHE_MAX = 400;
const IMG_MAX_BYTES = 6 * 1024 * 1024;

app.get("/img", async (req, res) => {
  const u = String(req.query.u || "");
  const known = [...news.values(), ...cyber.values()].some((s) => s.image === u);
  if (!known) return res.status(404).end();

  const hit = imgCache.get(u);
  if (hit) return res.set({ "Content-Type": hit.type, "Cache-Control": "public, max-age=86400" }).send(hit.buf);
  try {
    const r = await fetch(u, { headers: { "User-Agent": UA, Accept: "image/*" }, signal: AbortSignal.timeout(10000) });
    const type = r.headers.get("content-type") || "";
    if (!r.ok || !type.startsWith("image/")) throw new Error(`bad response ${r.status} ${type}`);
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > IMG_MAX_BYTES) throw new Error("image too large");
    imgCache.set(u, { type, buf });
    if (imgCache.size > IMG_CACHE_MAX) imgCache.delete(imgCache.keys().next().value); // drop the oldest
    res.set({ "Content-Type": type, "Cache-Control": "public, max-age=86400" }).send(buf);
  } catch {
    res.redirect(302, u); // proxy failed: let the browser try the original address
  }
});

// ---- errors: these two must come after all the routes ----
app.use("/api", notFound);  // unknown /api address -> 404 JSON
app.use(errorHandler);      // any error -> { error: "..." } with the right status

app.listen(PORT, async () => {
  console.log(`Akhbaar running on http://localhost:${PORT}`);
  connectDB(); // the news doesn't wait for the database
  await refreshAll(true);
  setInterval(refreshAll, REFRESH_MS);
});
