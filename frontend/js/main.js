// Starts the page: draws the tabs, asks the server for news every 2 minutes,
// and handles search, clicks, the phone menu and the countdown ring.
// It is the only script in index.html; it loads the other files with import.

import { $, esc, hhmm } from "./helpers.js";
import { getNews, getCyber, getSources } from "./api.js";
import { state, indexStories } from "./state.js";
import { handleBrokenPictures } from "./cards.js";
import { renderNews, renderChips } from "./news.js";
import { renderCyber } from "./cyber.js";
import { route } from "./study.js";
import { openReader, closePanel, setupReader } from "./reader.js";
import { openCommunity, searchCommunity, setupCommunity } from "./community.js";

const TABS = ["All", "Pakistan", "World", "Tech", "Cyber", "Community"];
const POLL_MS = 2 * 60 * 1000;   // ask the server for news every 2 minutes
const CYCLE_S = 25 * 60;         // the server's refresh cycle, for the countdown ring

let nextRefresh = null;  // when the server will fetch the feeds again
let pending = null;      // new stories waiting behind the "New stories are in" button
let waiting = false;     // true while waiting for the server to finish a refresh

// ---- draw everything ----
function render() {
  const tab = state.activeTab;
  $("tabs").innerHTML = TABS.map((t) => `<button aria-pressed="${t === tab}" data-t="${t}">${t === "All" ? "Top stories" : t}</button>`).join("");
  document.querySelectorAll(".nav-links a[data-t], .menu a[data-t]").forEach((a) => a.setAttribute("aria-current", a.dataset.t === tab));
  renderChips();

  const cyberOn = tab === "Cyber", communityOn = tab === "Community";
  $("cyberView").hidden = !cyberOn;
  $("communityView").hidden = !communityOn;
  $("bento").hidden = cyberOn || communityOn;
  if (communityOn) {
    $("moreWrap").hidden = true;
    // Community draws itself (community.js). Load fresh posts only when the tab is opened.
    if (state.shownTab !== "Community") openCommunity(state.searchText); else searchCommunity(state.searchText);
  }
  else if (cyberOn) { $("moreWrap").hidden = true; renderCyber(); }
  else renderNews();
  state.shownTab = tab;

  $("qChip").hidden = !state.searchText;
  $("qChip").textContent = `Search: “${state.searchText}” ✕`;
  renderStatus();
}

// The sources table in "How it works" and the live badge at the top.
function renderStatus() {
  const srcList = state.sourceList;
  $("srcRows").innerHTML = srcList.map((o) => `<tr>
      <td data-l="Outlet"><i class="dot" style="background:${esc(o.color)}"></i> ${esc(o.name)}</td>
      <td data-l="Section">${o.kind === "cyber" ? "Cyber · " + esc(o.region) : "News"}</td>
      <td data-l="Feed"><code>${esc(o.url.replace(/^https?:\/\//, ""))}</code></td>
      <td data-l="Items" class="n">${o.count ?? "–"}</td>
      <td data-l="Status">${o.ok === true ? `<span class="ok">● Live${o.via === "fallback" ? " (via Google News)" : ""}</span>` : o.ok === false ? `<span class="bad" title="${esc(o.error)}">● Failed</span>` : "Waiting"}</td></tr>`).join("");
  const live = srcList.filter((o) => o.ok).length;
  if (srcList.length) $("badge").textContent = `Live · ${live} of ${srcList.length} sources online${state.lastSeen ? " · updated " + hhmm(state.lastSeen) : ""}`;
}

// ---- talking to the server ----
async function loadSources() {
  state.sourceList = await getSources();
  state.sources = Object.fromEntries(state.sourceList.map((o) => [o.id, o]));
}

function setStories(data) {
  state.allStories = data.items;
  state.lastSeen = data.lastRefresh;
  indexStories();
}

// If the server refreshed while the reader is scrolled into the news, show a
// "new stories" button instead of moving the page under them.
async function poll(force = false) {
  try {
    const [data, cy] = await Promise.all([getNews(), getCyber()]);
    await loadSources();
    state.cyberStories = cy.items;
    nextRefresh = data.nextRefresh && new Date(data.nextRefresh);
    const reading = window.scrollY > $("news").offsetTop - 200 || !$("reader").hidden;
    if (force || !state.allStories.length || !reading) { setStories(data); pending = null; $("newbar").hidden = true; }
    else if (data.lastRefresh !== state.lastSeen) { pending = data; $("newbar").hidden = state.activeTab === "Cyber" || state.activeTab === "Community"; }
    indexStories();
    $("footUpd").textContent = data.lastRefresh ? `Last fetched ${hhmm(data.lastRefresh)} · refreshed every 25 minutes` : "Fetching feeds…";
    render();
    if (!$("study").hidden) route(); // refresh the Study page's latest stories
    if (!data.lastRefresh) setTimeout(poll, 4000); // server is still doing its first fetch
  } catch {
    $("badge").textContent = "Offline · retrying";
  }
}

// ---- search: hero form and CTA form share one search ----
function search(value) {
  state.searchText = value.trim();
  $("heroQ").value = $("ctaQ").value = state.searchText;
  render();
  $("news").scrollIntoView({ behavior: "smooth" });
}

// ---- clicks: tabs, source chips, cyber toggles, story cards ----
function handleClick(e) {
  if (e.target.closest("[data-study]")) return;            // tag/learn link: let the #study-… link work
  const t = e.target.closest("[data-t]");
  if (t) { state.activeTab = t.dataset.t; render(); return; } // nav links also change the hash to #news
  const c = e.target.closest("[data-s]");
  if (c) { const id = c.dataset.s; state.hiddenOutlets.has(id) ? state.hiddenOutlets.delete(id) : state.hiddenOutlets.add(id); render(); return; }
  const r = e.target.closest("[data-cr]");
  if (r) { state.cyberRegion = r.dataset.cr; render(); return; }
  const g = e.target.closest("[data-ct]");
  if (g) { state.cyberTag = g.dataset.ct; render(); return; }
  const o = e.target.closest("[data-open]");
  if (o) return openReader(state.storiesById.get(o.dataset.open));
  const card = e.target.closest(".card[data-id]");
  if (card) openReader(state.storiesById.get(card.dataset.id));
}

function handleKey(e) {
  if (e.key === "Escape") return closePanel();
  const card = e.target.closest?.(".card[data-id]");
  if (card && (e.key === "Enter" || e.key === " ") && !e.target.closest("[data-study]")) { e.preventDefault(); openReader(state.storiesById.get(card.dataset.id)); }
}

// ---- mobile menu ----
function setupMenu() {
  const menu = $("menu"), menuBtn = $("menuBtn");
  const setMenu = (open) => { menu.hidden = !open; menuBtn.setAttribute("aria-expanded", open); };
  menuBtn.onclick = () => setMenu(menu.hidden);
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
  addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });
  addEventListener("resize", () => { if (innerWidth > 980) setMenu(false); });
}

// ---- countdown ring to the server's next refresh ----
function tickCountdown() {
  if (!nextRefresh) return;
  const left = Math.max(0, Math.round((nextRefresh - Date.now()) / 1000));
  $("cd").textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  $("arc").setAttribute("stroke-dashoffset", (94.2 * (1 - left / CYCLE_S)).toFixed(1));
  if (left === 0 && !waiting) { waiting = true; setTimeout(() => { waiting = false; poll(); }, 20000); }
}

// ---- start the page ----
addEventListener("hashchange", route);
setupReader();
$("heroForm").onsubmit = (e) => { e.preventDefault(); search($("heroQ").value); };
$("ctaForm").onsubmit = (e) => { e.preventDefault(); search($("ctaQ").value); };
$("qChip").onclick = () => { state.searchText = ""; $("heroQ").value = $("ctaQ").value = ""; render(); };
document.addEventListener("click", handleClick);
document.addEventListener("keydown", handleKey);
$("newbar").onclick = () => { setStories(pending); pending = null; $("newbar").hidden = true; render(); $("news").scrollIntoView({ behavior: "smooth" }); };
$("checkNow").onclick = async () => { const b = $("checkNow"); b.disabled = true; b.classList.add("busy"); await poll(true); b.disabled = false; b.classList.remove("busy"); };
handleBrokenPictures();
setupMenu();
setInterval(tickCountdown, 1000);
setupCommunity();

route();
poll(true);
setInterval(poll, POLL_MS);
