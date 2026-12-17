// The Cyber section: the Pakistan | World switch, the threat tag filter, the
// cyber cards, and the "Learn" tiles that link to the Study pages.

import { $, esc, plural } from "./helpers.js";
import { state, matchesSearch } from "./state.js";
import { pictureHtml, outletLine, summaryHtml, cardHtml } from "./cards.js";
import { STUDY, TAGS, TAG_NAME } from "./study.js";

// ---- cards ----

// Links to the Study page of each threat tag on a story (also used in the quick-read panel).
export function tagLinks(story) {
  if (story.tags.length === 0) return "";
  const links = story.tags.map((tag) => `<a class="tag" href="#study-${tag}" data-study="${tag}">${esc(TAG_NAME[tag])}</a>`);
  return `<div class="tags">${links.join("")}</div>`;
}

function cyberCard(story) {
  const text = `<div class="top">${outletLine(story)}</div><h3>${esc(story.title)}</h3>${summaryHtml(story)}${tagLinks(story)}`;
  return cardHtml(story, "cy std", `${pictureHtml(story)}<div class="body">${text}</div>`);
}

// ---- which stories to show ----

function getRegionStories() {
  return state.cyberStories.filter((story) => story.region === state.cyberRegion);
}

function getVisibleCyberStories() {
  return getRegionStories().filter((story) => {
    // a threat is chosen and this story doesn't have its tag
    if (state.cyberTag && !story.tags.includes(state.cyberTag)) return false;
    if (!matchesSearch(story)) return false;
    return true;
  });
}

// ---- drawing ----

function renderRegionSwitch() {
  for (const button of document.querySelectorAll("#cyRegion button")) {
    button.setAttribute("aria-pressed", button.dataset.cr === state.cyberRegion);
  }
}

// "All threats" plus one button per tag, each with its number of stories in this region.
function renderTagButtons() {
  const regionStories = getRegionStories();
  const allButton = `<button data-ct="" aria-pressed="${state.cyberTag === ""}">All threats</button>`;
  const tagButtons = TAGS.map((tag) => {
    const count = regionStories.filter((story) => story.tags.includes(tag)).length;
    const isChosen = state.cyberTag === tag;
    return `<button data-ct="${tag}" aria-pressed="${isChosen}">${esc(TAG_NAME[tag])}<small>${count}</small></button>`;
  });
  $("cyTags").innerHTML = allButton + tagButtons.join("");
}

function renderCyberCards(stories) {
  if (stories.length) {
    $("cyGrid").innerHTML = `<div class="cy-cards">${stories.map(cyberCard).join("")}</div>`;
    return;
  }
  const text = state.cyberStories.length ? "Nothing matches this filter yet." : "Fetching the cyber desk…";
  $("cyGrid").innerHTML = `<div class="empty">${text}</div>`;
}

// "12 items · Pakistan · Phishing"
function renderCount(stories) {
  let text = `${plural(stories.length, "item", "items")} · ${state.cyberRegion}`;
  if (state.cyberTag) text += " · " + TAG_NAME[state.cyberTag];
  $("count").textContent = text;
}

function renderLearnTiles() {
  $("learn").innerHTML = TAGS.map((tag) => `<a class="learn-tile" href="#study-${tag}" data-study="${tag}">`
    + `<span class="lt-name">${esc(TAG_NAME[tag])}</span>`
    + `<span class="lt-line">${esc(STUDY[tag].line)}</span>`
    + `<span class="lt-go">Study →</span></a>`).join("");
}

export function renderCyber() {
  const stories = getVisibleCyberStories();
  renderRegionSwitch();
  renderTagButtons();
  renderCyberCards(stories);
  renderCount(stories);
  renderLearnTiles();
}
