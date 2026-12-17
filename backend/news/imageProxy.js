// The image proxy: GET /img?u=<picture link>
// The page loads every story picture through our server, and the server
// fetches it from the publisher. This gets around sites that block their
// pictures on other websites, and lets us keep a small cache.
// Safety: it only fetches picture links that came from our stored stories, so
// nobody can use our server to fetch any other address (this blocks SSRF).

const express = require("express");
const { USER_AGENT } = require("./readFeed");
const { isStoredImage } = require("./newsStore");

const CACHE_MAX = 200;                         // how many pictures to keep in memory
const MAX_BYTES = 6 * 1024 * 1024;             // refuse pictures bigger than 6 MB
const BROWSER_CACHE = "public, max-age=86400"; // the browser may keep a picture for one day
const DOWNLOAD_TIMEOUT_MS = 10000;             // give up on a slow site after 10 seconds

const cache = new Map(); // picture link -> { type, bytes }, oldest first

// Save a picture in the cache and forget the oldest one when it is full.
function remember(url, image) {
  cache.set(url, image);
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value); // a Map keeps its oldest entry first
}

// Download a picture from the publisher. Throws if it isn't a picture.
async function downloadImage(url) {
  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "image/*" },
    signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
  });
  const type = response.headers.get("content-type") || "";
  if (!response.ok || !type.startsWith("image/")) throw new Error("not a picture");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > MAX_BYTES) throw new Error("picture too large");
  return { type, bytes };
}

const router = express.Router();

router.get("/", async (req, res) => {
  const url = String(req.query.u || "");
  if (!isStoredImage(url)) return res.status(404).end(); // not one of our pictures: refuse
  try {
    let image = cache.get(url);
    if (!image) {
      image = await downloadImage(url);
      remember(url, image);
    }
    res.set({ "Content-Type": image.type, "Cache-Control": BROWSER_CACHE }).send(image.bytes);
  } catch {
    res.redirect(302, url); // we couldn't fetch it: let the browser try the original link
  }
});

module.exports = router;
