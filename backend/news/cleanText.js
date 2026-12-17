// Turns the messy HTML that publishers put in RSS feeds into short, plain
// text for the cards. Feeds often contain whole articles, embedded tweets,
// iframes, CSS, "Read More" links and "The post ... appeared first on ..."
// footers. None of that should reach a card.

const SUMMARY_MAX = 260; // a summary is at most about two sentences
const SUMMARY_MIN = 25;  // shorter than this is not worth showing

// Names of the HTML codes for special characters, e.g. &amp; means "&".
const NAMED = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…",
  mdash: "—", ndash: "–", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“",
  laquo: "«", raquo: "»", copy: "©", reg: "®", trade: "™", bull: "•", middot: "·",
};

// Blocks whose contents are code or embeds, not text a reader wants.
const JUNK_BLOCKS = /<(script|style|noscript|iframe|svg|figure|figcaption|blockquote|table|form|button|video|audio)\b[\s\S]*?<\/\1>/gi;

// Turns HTML codes like &amp; &#8217; &#x2019; into the real characters.
function decodeEntities(text) {
  return text
    .replace(/&#(\d+);/g, (code, number) => String.fromCodePoint(Number(number)))
    .replace(/&#x([0-9a-f]+);/gi, (code, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&([a-z]+);/gi, (code, name) => NAMED[name.toLowerCase()] ?? code);
}

// Removes every HTML tag, keeping only the text between them.
function removeHtml(text) {
  return text
    .replace(/<!--[\s\S]*?-->/g, " ")                   // HTML comments
    .replace(JUNK_BLOCKS, " ")                          // code and embeds, with their contents
    .replace(/<(br|\/p|\/div|\/li|\/h\d)\s*\/?>/gi, " ") // line breaks become spaces
    .replace(/<[^>]+>/g, " ");                          // every other tag
}

// Removes leftovers that publishers add around the real text.
function removeJunkText(text) {
  return text
    .replace(/\s+/g, " ")
    .replace(/The post .{0,300}? appeared first on .{0,80}?\.?$/i, " ")
    .replace(/\b(Read More|Continue reading|Read the full story)\b[\s.…»›→]*$/i, " ")
    .replace(/\[(…|\.\.\.)\]/g, " ")    // [...] at the end of a cut-off teaser
    .replace(/https?:\/\/\S+/g, " ")    // stray web addresses
    .replace(/\{[^{}]{0,200}\}/g, " ")  // leftover CSS or JSON fragments
    .replace(/\s+/g, " ")
    .trim();
}

function cleanText(html = "") {
  let text = String(html);
  // Some feeds encode their HTML twice (&lt;p&gt;), so decode once first if needed.
  if (/&lt;\/?[a-z]/i.test(text)) text = decodeEntities(text);
  return removeJunkText(decodeEntities(removeHtml(text)));
}

// Many feeds start the summary with the headline again: remove it.
function removeTitle(text, title) {
  const lowerTitle = title.trim().toLowerCase();
  if (!lowerTitle || !text.toLowerCase().startsWith(lowerTitle)) return text;
  return text.slice(lowerTitle.length).replace(/^[\s:.\-–—]+/, "");
}

// Cuts long text at the end of a sentence, or else at a word with "…".
function cutAtSentence(text) {
  const start = text.slice(0, SUMMARY_MAX);
  const lastSentenceEnd = Math.max(start.lastIndexOf(". "), start.lastIndexOf("? "), start.lastIndexOf("! "));
  if (lastSentenceEnd > 90) return start.slice(0, lastSentenceEnd + 1); // only if it keeps enough text
  return start.slice(0, start.lastIndexOf(" ")) + "…";
}

// Makes a summary of about two sentences, ending cleanly.
function summarize(html, title = "") {
  const text = removeTitle(cleanText(html), title);
  if (text.length < SUMMARY_MIN) return "";
  if (text.length <= SUMMARY_MAX) return text;
  return cutAtSentence(text);
}

module.exports = { cleanText, summarize };
