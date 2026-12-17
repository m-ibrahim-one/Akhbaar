// Every source Akhbaar reads. To add one, add a line here.
// Every source is an RSS feed, read by the same code (readFeed.js).
//
// region       = where the OUTLET is from. The Pakistan and World tabs filter
//                by this, so World only ever shows world outlets (BBC, Al Jazeera).
// kind         = "news" (main front page) or "cyber" (the Cyber section)
// fallback     = a backup address to try when the main one can't be reached
// stripTitle   = text to remove from the end of every headline
// securityOnly = keep only security stories (the site also covers general tech)

const NEWS = [
  { id: "dawn", name: "Dawn",            color: "#0a5c36", region: "Pakistan", url: "https://www.dawn.com/feeds/home" },
  { id: "pp",   name: "ProPakistani",    color: "#e85d04", region: "Pakistan", url: "https://propakistani.pk/feed/" },
  { id: "et",   name: "Express Tribune", color: "#1d4e89", region: "Pakistan", url: "https://tribune.com.pk/feed/pakistan" },
  { id: "bbc",  name: "BBC News",        color: "#b80000", region: "World",    url: "https://feeds.bbci.co.uk/news/world/rss.xml" },
  {
    id: "aj", name: "Al Jazeera", color: "#c79a2c", region: "World",
    url: "https://www.aljazeera.com/xml/rss/all.xml",
    // aljazeera.com is unreachable on some networks. Google News lists the same
    // headlines (without photos or summaries) and links back to Al Jazeera.
    fallback: "https://news.google.com/rss/search?q=site:aljazeera.com+when:2d&hl=en-US&gl=US&ceid=US:en",
    stripTitle: / - Al Jazeera$/,
  },
].map((source) => ({ ...source, kind: "news" }));

const CYBER = [
  // Pakistan
  { id: "tj",   name: "TechJuice",    color: "#0f766e", region: "Pakistan", url: "https://www.techjuice.pk/category/technology/cybersecurity/feed/" },
  { id: "ppcc", name: "ProPakistani", color: "#e85d04", region: "Pakistan", url: "https://propakistani.pk/category/cyber-crime/feed/" },
  { id: "ppcs", name: "ProPakistani", color: "#e85d04", region: "Pakistan", url: "https://propakistani.pk/category/cybersecurity/feed/" },
  // World
  { id: "bc",   name: "BleepingComputer", color: "#1e3a8a", region: "World", url: "https://www.bleepingcomputer.com/feed/", securityOnly: true },
  { id: "thn",  name: "The Hacker News",  color: "#0369a1", region: "World", url: "https://feeds.feedburner.com/TheHackersNews" },
].map((source) => ({ ...source, kind: "cyber" }));

module.exports = { NEWS, CYBER };
