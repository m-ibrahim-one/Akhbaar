// Starts the page: draws the tabs, asks the server for news every 2 minutes,
// and handles search, clicks, the phone menu and the countdown ring.
// It is the only script in index.html; it loads the other files with import.

import { $, esc, clockTime } from "./helpers.js";
import { getNews, getCyber, getSources } from "./api.js";
import { state, indexStories } from "./state.js";
import { handleBrokenPictures } from "./cards.js";
import { renderNews, renderChips } from "./news.js";
import { renderCyber } from "./cyber.js";
import { showPageFromAddress } from "./study.js";
import { openStory, closePanel, setupReader } from "./reader.js";
import { openCommunity, searchCommunity, setupCommunity } from "./community.js";

const TABS = ["All", "Pakistan", "World", "Tech", "Cyber", "Community"];
const POLL_MS = 2 * 60 * 1000;            // ask the server for news every 2 minutes
const FIRST_FETCH_RETRY_MS = 4000;        // ask again soon while the server is still fetching for the first time
const SERVER_CYCLE_S = 25 * 60;           // the server reads the feeds every 25 minutes
const WAIT_AFTER_REFRESH_MS = 20000;      // give the server time to finish reading before asking
const RING_LENGTH = 94.2;                 // length of the countdown circle's line (2 × π × radius 15)
const MENU_BREAKPOINT_PX = 980;           // wider than this, the normal links show instead of the menu
const READING_MARGIN_PX = 200;

let nextRefresh = null;  // when the server will read the feeds again
let pending = null;      // new stories waiting behind the "New stories are in" button
let waiting = false;     // true while waiting for the server to finish a refresh

// ---- drawing ----

function renderTabs() {
  const tabButtons = TABS.map((tab) => {
    const label = tab === "All" ? "Top stories" : tab;
    return `<button aria-pressed="${tab === state.activeTab}" data-t="${tab}">${label}</button>`;
  });
  $("tabs").innerHTML = tabButtons.join("");
  // the same tabs as links in the navigation bar and the phone menu
  for (const link of document.querySelectorAll(".nav-links a[data-t], .menu a[data-t]")) {
    link.setAttribute("aria-current", link.dataset.t === state.activeTab);
  }
}

// Shows the part of the page for the active tab: Cyber, Community, or the news grid.
function renderActiveSection() {
  const tab = state.activeTab;
  $("cyberView").hidden = tab !== "Cyber";
  $("communityView").hidden = tab !== "Community";
  $("bento").hidden = tab === "Cyber" || tab === "Community";
  if (tab === "Community") {
    $("moreWrap").hidden = true;
    // Community draws itself (community.js). Fresh posts are loaded only when the tab is first opened.
    if (state.shownTab !== "Community") openCommunity(state.searchText);
    else searchCommunity(state.searchText);
  } else if (tab === "Cyber") {
    $("moreWrap").hidden = true;
    renderCyber();
  } else {
    renderNews();
  }
  state.shownTab = tab;
}

function renderSearchChip() {
  $("qChip").hidden = !state.searchText;
  $("qChip").textContent = `Search: “${state.searchText}” ✕`;
}

// "● Live", "● Live (via Google News)", "● Failed" or "Waiting"
function statusCell(outlet) {
  if (outlet.ok === true) {
    const viaGoogle = outlet.via === "fallback" ? " (via Google News)" : "";
    return `<span class="ok">● Live${viaGoogle}</span>`;
  }
  if (outlet.ok === false) return `<span class="bad" title="${esc(outlet.error)}">● Failed</span>`;
  return "Waiting"; // the server hasn't read this feed yet
}

// One row of the sources table in "How it works". data-l is the column name shown on phones.
function sourceRow(outlet) {
  const section = outlet.kind === "cyber" ? "Cyber · " + esc(outlet.region) : "News";
  const feed = esc(outlet.url.replace(/^https?:\/\//, ""));
  return `<tr>
      <td data-l="Outlet"><i class="dot" style="background:${esc(outlet.color)}"></i> ${esc(outlet.name)}</td>
      <td data-l="Section">${section}</td>
      <td data-l="Feed"><code>${feed}</code></td>
      <td data-l="Items" class="n">${outlet.count ?? "–"}</td>
      <td data-l="Status">${statusCell(outlet)}</td></tr>`;
}

// The sources table and the "Live · 9 of 10 sources online" badge at the top.
function renderStatus() {
  const outlets = state.outletList;
  $("srcRows").innerHTML = outlets.map(sourceRow).join("");
  if (outlets.length === 0) return;
  const liveCount = outlets.filter((outlet) => outlet.ok).length;
  const updated = state.lastFetched ? " · updated " + clockTime(state.lastFetched) : "";
  $("badge").textContent = `Live · ${liveCount} of ${outlets.length} sources online${updated}`;
}

function render() {
  renderTabs();
  renderChips();
  renderActiveSection();
  renderSearchChip();
  renderStatus();
}

// ---- talking to the server ----

async function loadOutlets() {
  state.outletList = await getSources();
  state.outletsById = Object.fromEntries(state.outletList.map((outlet) => [outlet.id, outlet]));
}

function showStories(news) {
  state.allStories = news.items;
  state.lastFetched = news.lastRefresh;
  indexStories();
}

// true when the reader has scrolled down into the stories or has the panel open.
function isReading() {
  const scrolledIntoNews = window.scrollY > $("news").offsetTop - READING_MARGIN_PX;
  return scrolledIntoNews || !$("reader").hidden;
}

// Asks the server for the latest stories. If the server refreshed while the
// reader is reading, a "New stories are in" button appears instead of
// changing the page under them.
async function poll(force = false) {
  try {
    const [news, cyber] = await Promise.all([getNews(), getCyber()]);
    await loadOutlets();
    state.cyberStories = cyber.items;
    nextRefresh = news.nextRefresh && new Date(news.nextRefresh);
    if (force || state.allStories.length === 0 || !isReading()) {
      showStories(news);
      pending = null;
      $("newbar").hidden = true;
    } else if (news.lastRefresh !== state.lastFetched) {
      pending = news;
      $("newbar").hidden = state.activeTab === "Cyber" || state.activeTab === "Community";
    }
    indexStories();
    $("footUpd").textContent = news.lastRefresh
      ? `Last fetched ${clockTime(news.lastRefresh)} · refreshed every 25 minutes`
      : "Fetching feeds…";
    render();
    if (!$("study").hidden) showPageFromAddress(); // update the Study page's latest stories
    if (!news.lastRefresh) setTimeout(poll, FIRST_FETCH_RETRY_MS);
  } catch {
    $("badge").textContent = "Offline · retrying";
  }
}

function showPendingStories() {
  showStories(pending);
  pending = null;
  $("newbar").hidden = true;
  render();
  $("news").scrollIntoView({ behavior: "smooth" });
}

async function checkForNews() {
  const button = $("checkNow");
  button.disabled = true;
  button.classList.add("busy");
  await poll(true);
  button.disabled = false;
  button.classList.remove("busy");
}

// ---- search: the hero form and the bottom form share one search ----

function search(text) {
  state.searchText = text.trim();
  $("heroQ").value = state.searchText;
  $("ctaQ").value = state.searchText;
  render();
  $("news").scrollIntoView({ behavior: "smooth" });
}

function clearSearch() {
  state.searchText = "";
  $("heroQ").value = "";
  $("ctaQ").value = "";
  render();
}

// ---- clicks and keys ----

function toggleOutlet(outletId) {
  if (state.hiddenOutlets.has(outletId)) state.hiddenOutlets.delete(outletId);
  else state.hiddenOutlets.add(outletId);
}

// One click listener for the whole page: tabs, outlet chips, cyber filters and story cards.
function handleClick(event) {
  const clicked = (selector) => event.target.closest(selector);
  if (clicked("[data-study]")) return; // a tag or Learn tile: let its #study-... link work
  const tabButton = clicked("[data-t]");
  const outletChip = clicked("[data-s]");
  const regionButton = clicked("[data-cr]");
  const tagButton = clicked("[data-ct]");
  if (tabButton) state.activeTab = tabButton.dataset.t; // nav links also change the address to #news
  else if (outletChip) toggleOutlet(outletChip.dataset.s);
  else if (regionButton) state.cyberRegion = regionButton.dataset.cr;
  else if (tagButton) state.cyberTag = tagButton.dataset.ct;
  if (tabButton || outletChip || regionButton || tagButton) {
    render();
    return;
  }
  const storyButton = clicked("[data-open]") || clicked(".card[data-id]"); // Study page list or story card
  if (storyButton) openStory(state.storiesById.get(storyButton.dataset.open || storyButton.dataset.id));
}

function handleKey(event) {
  if (event.key === "Escape") return closePanel();
  // Enter or Space on a focused story card opens it, like a click.
  const card = event.target.closest?.(".card[data-id]");
  if (!card || event.target.closest("[data-study]")) return;
  if (event.key !== "Enter" && event.key !== " ") return;
  event.preventDefault();
  openStory(state.storiesById.get(card.dataset.id));
}

// ---- phone menu ----

function setupMenu() {
  const menu = $("menu");
  const menuButton = $("menuBtn");
  const setMenuOpen = (open) => {
    menu.hidden = !open;
    menuButton.setAttribute("aria-expanded", open);
  };
  menuButton.onclick = () => setMenuOpen(menu.hidden);
  menu.addEventListener("click", (event) => {
    if (event.target.closest("a")) setMenuOpen(false); // a link was chosen
  });
  addEventListener("keydown", (event) => {
    if (event.key === "Escape") setMenuOpen(false);
  });
  addEventListener("resize", () => {
    if (innerWidth > MENU_BREAKPOINT_PX) setMenuOpen(false);
  });
}

// ---- countdown ring to the server's next refresh ----

function tickCountdown() {
  if (!nextRefresh) return;
  const secondsLeft = Math.max(0, Math.round((nextRefresh - Date.now()) / 1000));
  const seconds = String(secondsLeft % 60).padStart(2, "0");
  $("cd").textContent = `${Math.floor(secondsLeft / 60)}:${seconds}`;
  // the ring fills up as the next refresh gets closer
  const offset = RING_LENGTH * (1 - secondsLeft / SERVER_CYCLE_S);
  $("arc").setAttribute("stroke-dashoffset", offset.toFixed(1));
  if (secondsLeft === 0 && !waiting) {
    waiting = true;
    setTimeout(() => {
      waiting = false;
      poll();
    }, WAIT_AFTER_REFRESH_MS);
  }
}

// ---- start the page ----

function setupSearch() {
  $("heroForm").onsubmit = (event) => {
    event.preventDefault(); // stay on the page instead of sending the form
    search($("heroQ").value);
  };
  $("ctaForm").onsubmit = (event) => {
    event.preventDefault();
    search($("ctaQ").value);
  };
  $("qChip").onclick = clearSearch;
}

addEventListener("hashchange", showPageFromAddress);
setupReader();
setupSearch();
document.addEventListener("click", handleClick);
document.addEventListener("keydown", handleKey);
$("newbar").onclick = showPendingStories;
$("checkNow").onclick = checkForNews;
handleBrokenPictures();
setupMenu();
setInterval(tickCountdown, 1000);
setupCommunity();

showPageFromAddress();
poll(true);
setInterval(poll, POLL_MS);
