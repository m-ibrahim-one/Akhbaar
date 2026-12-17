// Small tools used by the other files: find an element, make text safe to put
// in HTML, and show times like "5 min ago".

const MINUTE_MS = 60 * 1000;

// The characters that have a special meaning in HTML, and their safe codes.
const HTML_CODES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

// Shortcut for document.getElementById("...")
export function $(id) {
  return document.getElementById(id);
}

// Makes text safe to put inside HTML, so a headline can never run as code
// (this protects against XSS). Every text from the server goes through esc().
export function esc(text) {
  return String(text ?? "").replace(/[&<>"']/g, (char) => HTML_CODES[char]);
}

// "just now", "5 min ago", "3 h ago", "yesterday", or a date like "12 Dec"
export function timeAgo(isoTime) {
  const minutes = Math.round((Date.now() - new Date(isoTime)) / MINUTE_MS);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  if (hours < 48) return "yesterday";
  return new Date(isoTime).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

// "14:05"
export function clockTime(isoTime) {
  return new Date(isoTime).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

// plural(1, "story", "stories") = "1 story", plural(5, "story", "stories") = "5 stories"
export function plural(count, one, many) {
  const word = count === 1 ? one : many;
  return `${count} ${word}`;
}
