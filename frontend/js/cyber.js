// The Cyber section: the Pakistan | World switch, the threat tag filter, the
// cyber cards, and the "Learn" tiles that link to the Study pages.

import { $, esc } from "./helpers.js";
import { state, matchesSearch } from "./state.js";
import { media, meta, sum, shell } from "./cards.js";
import { STUDY, TAGS, TAG_NAME } from "./study.js";

// Links to the Study page of each threat tag on a story (also used in the quick-read panel).
export const tagLinks = (s) => (s.tags.length ? `<div class="tags">${s.tags.map((t) => `<a class="tag" href="#study-${t}" data-study="${t}">${esc(TAG_NAME[t])}</a>`).join("")}</div>` : "");
const cyCard = (s) => shell(s, "cy std", `${media(s)}<div class="body"><div class="top">${meta(s)}</div><h3>${esc(s.title)}</h3>${sum(s)}${tagLinks(s)}</div>`);

const cyVisible = () => state.cyberStories.filter((s) => s.region === state.cyberRegion && (!state.cyberTag || s.tags.includes(state.cyberTag)) && matchesSearch(s));

export function renderCyber() {
  const { cyberRegion, cyberTag } = state;
  document.querySelectorAll("#cyRegion button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.cr === cyberRegion));
  const inRegion = state.cyberStories.filter((s) => s.region === cyberRegion);
  $("cyTags").innerHTML = [["", "All threats"], ...TAGS.map((t) => [t, TAG_NAME[t]])]
    .map(([t, n]) => `<button data-ct="${t}" aria-pressed="${cyberTag === t}">${esc(n)}${t ? `<small>${inRegion.filter((s) => s.tags.includes(t)).length}</small>` : ""}</button>`).join("");
  const L = cyVisible();
  $("cyGrid").innerHTML = L.length
    ? `<div class="cy-cards">${L.map(cyCard).join("")}</div>`
    : `<div class="empty">${state.cyberStories.length ? "Nothing matches this filter yet." : "Fetching the cyber desk…"}</div>`;
  $("count").textContent = `${L.length} ${L.length === 1 ? "item" : "items"} · ${cyberRegion}${cyberTag ? " · " + TAG_NAME[cyberTag] : ""}`;
  $("learn").innerHTML = TAGS.map((t) => `<a class="learn-tile" href="#study-${t}" data-study="${t}"><span class="lt-name">${esc(TAG_NAME[t])}</span><span class="lt-line">${esc(STUDY[t].line)}</span><span class="lt-go">Study →</span></a>`).join("");
}
