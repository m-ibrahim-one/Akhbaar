// The Cyber section's collectors. Each one returns cyber items in one shape:
// { id, type, title, link, summary, image, source, region, tags, publishedAt, extra }
// type = "news" | "advisory" | "ransom" | "kev"  (shown as the card label)

const crypto = require("crypto");
const { readFeed, UA } = require("./feeds");
const { cleanText, summarize } = require("./clean");
const { tagStory } = require("./tags");

const countryName = (code) => {
  try { return new Intl.DisplayNames(["en"], { type: "region" }).of(code.toUpperCase()); } catch { return code; }
};
const hash = (s) => crypto.createHash("sha1").update(String(s)).digest("hex").slice(0, 12);

// ---- 1. RSS feeds (TechJuice, ProPakistani, BleepingComputer, The Hacker News)
// Promotional posts are dropped. BleepingComputer also covers general tech, so
// for it we keep only stories in its "Security" category or with a threat tag.
const PROMO = /\b(webinar|sponsored|partner content|giveaway|deal of the day|% off)\b/i;

async function fromFeed(src, existing) {
  const { stories, total } = await readFeed(src, existing);
  const items = [];
  for (const s of stories) {
    if (PROMO.test(s.title) || /^sponsored/i.test(s.creator)) continue;
    const tags = tagStory(s.title, s.summary);
    if (src.securityOnly && !s.categories.some((c) => /security/i.test(c)) && !tags.length) continue;
    items.push({
      id: s.id, type: "news", title: s.title, link: s.link, summary: s.summary, image: s.image,
      source: src.id, region: src.region, tags, publishedAt: s.publishedAt, extra: {},
    });
  }
  return { items, total };
}

// ---- 2. PKCERT advisories (no RSS: read the advisories page) -----------------
// The page lists links like <a href=".../advisory/26/29.pdf">Advisory No 29: Title</a>.
// It shows no dates, so we ask the server for each PDF's Last-Modified date
// with a HEAD request (cheap: no download) and remember it.
const pdfDates = new Map();

async function fromPkcert(src) {
  const res = await fetch(src.url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const html = await res.text();
  const re = /href="(https:\/\/pkcert\.gov\.pk\/advisory\/(\d+)\/(\d+)\.pdf)"[^>]*>(?:\s*<i[^>]*><\/i>)?\s*([^<]+)</g;
  const found = [...html.matchAll(re)].slice(0, 15);
  if (!found.length) throw new Error("no advisories found (page layout may have changed)");

  const items = [];
  for (const [, link, yy, num, text] of found) {
    if (!pdfDates.has(link)) {
      let date = new Date().toISOString(); // fallback: first time we saw it
      try {
        const h = await fetch(link, { method: "HEAD", headers: { "User-Agent": UA }, signal: AbortSignal.timeout(10000) });
        const lm = h.headers.get("last-modified");
        if (lm) date = new Date(lm).toISOString();
      } catch { /* keep fallback date */ }
      pdfDates.set(link, date);
    }
    const full = cleanText(text);
    const title = full.replace(/^Advisory No\.?\s*\d+\s*[:\-–]\s*/i, "") || full;
    items.push({
      id: link, type: "advisory", title, link,
      summary: `Official advisory No ${num} (20${yy}) from Pakistan's National CERT. It opens as a PDF with the affected systems and the steps to take.`,
      image: null, source: src.id, region: src.region,
      tags: tagStory(title), publishedAt: pdfDates.get(link),
      extra: { number: Number(num), year: 2000 + Number(yy) },
    });
  }
  return { items, total: found.length };
}

// ---- 3. Ransomware claims (ransomware.live API PRO, free token) --------------
// Terms we follow: credit "Source: Ransomware.live" with a link, poll no more
// often than every 30 minutes, never pass visitors' queries through, and never
// republish raw data. We show the GROUP and the victim's SECTOR, not the
// victim's name, and we link to the group's page, not the victim's.
const RL_BASE = process.env.RANSOMWARE_LIVE_BASE || "https://api-pro.ransomware.live";

async function rlGet(path) {
  const key = process.env.RANSOMWARE_LIVE_KEY;
  if (!key) throw new Error("needs a free API key: add RANSOMWARE_LIVE_KEY to .env");
  const r = await fetch(RL_BASE + path, {
    headers: { "X-API-KEY": key, Accept: "application/json", "User-Agent": UA },
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const j = await r.json();
  return Array.isArray(j) ? j : j.victims || j.data || j.results || [];
}

function claimItem(v, src) {
  const raw = String(v.group || v.group_name || "unknown");
  const group = raw.charAt(0).toUpperCase() + raw.slice(1); // "qilin" -> "Qilin"
  const sector = v.activity || v.sector || "";
  const known = sector && !/^(not found|unknown|n\/a)$/i.test(sector);
  const country = v.country ? countryName(v.country) : "an unknown country";
  const date = v.discovered || v.attackdate || v.published || v.date || new Date().toISOString();
  return {
    id: "rl:" + hash(`${raw}|${v.victim || v.post_title || v.domain || ""}|${date}`),
    type: "ransom",
    title: `Claimed by ${group}`,
    link: `https://www.ransomware.live/group/${encodeURIComponent(raw.toLowerCase())}`,
    summary: `${known ? `${/^[aeiou]/i.test(sector) ? "An" : "A"} ${sector.toLowerCase()} organisation` : "An organisation"} in ${country} was listed on the ${group} group's leak site. This is the attackers' claim and may not be confirmed.`,
    image: null, source: src.id, region: src.region, tags: ["ransomware"],
    publishedAt: new Date(date).toISOString(),
    extra: { group, sector: known ? sector : "Not disclosed", country },
  };
}

async function fromRansomware(src) {
  let list;
  if (src.country) {
    const year = new Date().getFullYear();
    list = await rlGet(`/victims/?country=${src.country}&year=${year}`);
    if (list.length < 6) list = list.concat(await rlGet(`/victims/?country=${src.country}&year=${year - 1}`));
  } else {
    list = (await rlGet("/victims/recent?order=discovered")).filter((v) => (v.country || "").toUpperCase() !== "PK");
  }
  const items = [...new Map(list.map((v) => claimItem(v, src)).map((it) => [it.id, it])).values()]; // drop repeats
  items.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  return { items: items.slice(0, 24), total: list.length };
}

// ---- 4. CISA Known Exploited Vulnerabilities (JSON on GitHub) ----------------
// Bugs that attackers are confirmed to be using right now. We show the newest 12
// so they don't crowd out the news.
async function fromKev(src) {
  const r = await fetch(src.url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const j = await r.json();
  const list = [...j.vulnerabilities].sort((a, b) => b.dateAdded.localeCompare(a.dateAdded)).slice(0, 12);
  const items = list.map((v) => ({
    id: "kev:" + v.cveID, type: "kev",
    title: v.vulnerabilityName || `${v.vendorProject} ${v.product} vulnerability`,
    link: `https://nvd.nist.gov/vuln/detail/${v.cveID}`,
    summary: summarize(v.shortDescription || ""),
    image: null, source: src.id, region: src.region,
    tags: ["vulnerability", ...(v.knownRansomwareCampaignUse === "Known" ? ["ransomware"] : [])],
    publishedAt: new Date(v.dateAdded + "T00:00:00Z").toISOString(),
    extra: {
      cve: v.cveID, vendor: v.vendorProject, product: v.product, dateAdded: v.dateAdded,
      dueDate: v.dueDate, action: v.requiredAction, ransomware: v.knownRansomwareCampaignUse === "Known",
    },
  }));
  return { items, total: j.count || j.vulnerabilities.length };
}

// How often each type may be fetched (ransomware.live asks for >= 30 min).
const EVERY = { feed: 25, pkcert: 25, ransomware: 60, kev: 6 * 60 }; // minutes

async function collect(src, existing) {
  if (src.type === "feed") return fromFeed(src, existing);
  if (src.type === "pkcert") return fromPkcert(src);
  if (src.type === "ransomware") return fromRansomware(src);
  if (src.type === "kev") return fromKev(src);
  throw new Error("unknown source type " + src.type);
}

module.exports = { collect, EVERY };
