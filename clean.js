// Turns the messy HTML that publishers put in RSS <description> fields into a
// short, plain-text summary. Feeds often contain whole articles, embedded
// tweets (<blockquote> + <script>), iframes, CSS, "Read More" links and
// "The post ... appeared first on ..." footers — none of that should reach a card.

const NAMED = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…",
  mdash: "—", ndash: "–", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“",
  laquo: "«", raquo: "»", copy: "©", reg: "®", trade: "™", bull: "•", middot: "·",
};

function decodeEntities(s) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&([a-z]+);/gi, (m, name) => NAMED[name.toLowerCase()] ?? m);
}

function cleanText(html = "") {
  let s = String(html);
  // Some feeds escape their HTML twice (&lt;p&gt;), so decode once first if needed
  if (/&lt;\/?[a-z]/i.test(s)) s = decodeEntities(s);
  s = s
    .replace(/<!--[\s\S]*?-->/g, " ")
    // drop whole blocks whose contents are code or embeds, not prose
    .replace(/<(script|style|noscript|iframe|svg|figure|figcaption|blockquote|table|form|button|video|audio)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<(br|\/p|\/div|\/li|\/h\d)\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  s = decodeEntities(s)
    .replace(/\s+/g, " ")
    .replace(/The post .{0,300}? appeared first on .{0,80}?\.?$/i, " ")
    .replace(/\b(Read More|Continue reading|Read the full story)\b[\s.…»›→]*$/i, " ")
    .replace(/\[(…|\.\.\.)\]/g, " ")
    .replace(/https?:\/\/\S+/g, " ")             // stray URLs
    .replace(/\{[^{}]{0,200}\}/g, " ")           // leftover CSS/JSON fragments
    .replace(/\s+/g, " ")
    .trim();
  return s;
}

// Cut to roughly two sentences (max ~260 chars), ending cleanly.
function summarize(html, title = "") {
  let s = cleanText(html);
  const t = title.trim().toLowerCase();
  if (t && s.toLowerCase().startsWith(t)) s = s.slice(t.length).replace(/^[\s:.\-–—]+/, "");
  if (s.length < 25) return "";
  const MAX = 260;
  if (s.length <= MAX) return s;
  const cut = s.slice(0, MAX);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
  if (end > 90) return cut.slice(0, end + 1);
  return cut.slice(0, cut.lastIndexOf(" ")) + "…";
}

module.exports = { cleanText, summarize, decodeEntities };
