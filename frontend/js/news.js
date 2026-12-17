// The main news: the source chips, the bento grid of big and small cards, and
// the "more stories" list below it, for the Top stories, Pakistan, World and Tech tabs.

import { $, esc } from "./helpers.js";
import { state, getOutlet, matchesSearch } from "./state.js";
import { media, meta, sum, shell } from "./cards.js";

// ---- news cards ----
const foot = (s) => `<div class="foot-row"><span class="cat">${esc(s.category)}</span><span class="qr">Quick read</span></div>`;
const bigCard = (s) => shell(s, "big span2", `${media(s)}<div class="shade"></div><div class="body">${meta(s)}<h3>${esc(s.title)}</h3>${sum(s)}${foot(s)}</div>`);
const stdCard = (s) => shell(s, "std", `${media(s)}<div class="body">${meta(s)}<h3>${esc(s.title)}</h3>${sum(s)}${foot(s)}</div>`);
const listRow = (s) => shell(s, "row", `${media(s)}<div class="body">${meta(s)}<h3>${esc(s.title)}</h3>${sum(s)}</div>`);

// ---- what the reader currently wants to see ----
// Pakistan / World follow the OUTLET's region (so World = BBC + Al Jazeera only);
// Tech follows each story's own region.
function visible() {
  const tab = state.activeTab;
  return state.allStories.filter((s) => !state.hiddenOutlets.has(s.source) &&
    (tab === "All" || (tab === "Pakistan" || tab === "World" ? getOutlet(s).region === tab : s.region === tab)) &&
    matchesSearch(s));
}

// The buttons that switch each news outlet on or off, with its story count.
export function renderChips() {
  const newsSrc = state.sourceList.filter((o) => o.kind === "news");
  $("chips").innerHTML = newsSrc.map((o) => `<button aria-pressed="${!state.hiddenOutlets.has(o.id)}" data-s="${esc(o.id)}"><i class="dot" style="background:${esc(o.color)}"></i>${esc(o.name)}<small>${state.allStories.filter((s) => s.source === o.id).length}</small></button>`).join("");
}

export function renderNews() {
  // Bento: [big][std] / [std][big] / [std][std][std]. Big slots prefer stories with photos.
  const L = visible();
  const rest = [...L];
  const take = () => rest.shift();
  const takePhoto = () => { const i = rest.findIndex((s) => s.image); return i >= 0 ? rest.splice(i, 1)[0] : rest.shift(); };
  const slots = [["big", takePhoto()], ["std", take()], ["std", take()], ["big", takePhoto()], ["std", take()], ["std", take()], ["std", take()]];
  $("bento").innerHTML = L.length
    ? slots.filter(([, s]) => s).map(([k, s]) => (k === "big" ? bigCard(s) : stdCard(s))).join("")
    : `<div class="empty">${state.allStories.length ? "No stories match. Try another section, clear the search or switch a source back on." : "Fetching the latest news…"}</div>`;
  $("moreWrap").hidden = !rest.length;
  $("grid").innerHTML = rest.map(listRow).join("");
  const ns = new Set(L.map((s) => s.source)).size;
  $("count").textContent = `${L.length} ${L.length === 1 ? "story" : "stories"} from ${ns} ${ns === 1 ? "source" : "sources"}`;
}
