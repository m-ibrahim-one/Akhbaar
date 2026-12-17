// The main news: the outlet chips, the bento grid of big and small cards, and
// the "more stories" list below it, for the Top stories, Pakistan, World and Tech tabs.

import { $, esc, plural } from "./helpers.js";
import { state, getOutlet, matchesSearch } from "./state.js";
import { pictureHtml, outletLine, summaryHtml, cardHtml } from "./cards.js";

// The bento grid: [big][small] / [small][big] / [small][small][small]
const BENTO_SLOTS = ["big", "small", "small", "big", "small", "small", "small"];

// ---- cards ----

function cardFooter(story) {
  return `<div class="foot-row"><span class="cat">${esc(story.category)}</span><span class="qr">Quick read</span></div>`;
}

function cardText(story) {
  return `${outletLine(story)}<h3>${esc(story.title)}</h3>${summaryHtml(story)}`;
}

// Big card: the photo fills the card and a dark fade ("shade") keeps the text readable.
function bigCard(story) {
  const inner = `${pictureHtml(story)}<div class="shade"></div><div class="body">${cardText(story)}${cardFooter(story)}</div>`;
  return cardHtml(story, "big span2", inner);
}

function smallCard(story) {
  const inner = `${pictureHtml(story)}<div class="body">${cardText(story)}${cardFooter(story)}</div>`;
  return cardHtml(story, "std", inner);
}

// A row in the "more stories" list below the grid.
function listRow(story) {
  const inner = `${pictureHtml(story)}<div class="body">${cardText(story)}</div>`;
  return cardHtml(story, "row", inner);
}

// ---- which stories to show ----

// Pakistan and World go by the outlet's country (Dawn = Pakistan, BBC = World),
// so World only ever shows BBC News and Al Jazeera. Tech goes by the story's topic.
function matchesTab(story) {
  const tab = state.activeTab;
  if (tab === "All") return true;
  if (tab === "Pakistan" || tab === "World") return getOutlet(story).region === tab;
  return story.region === tab;
}

// Returns the stories that should appear in the current tab.
function getVisibleStories() {
  return state.allStories.filter((story) => {
    if (state.hiddenOutlets.has(story.source)) return false; // reader turned this outlet off
    if (!matchesTab(story)) return false;
    if (!matchesSearch(story)) return false;
    return true;
  });
}

// Takes the first story with a photo out of the list (or the first story if none has one).
function takeStoryWithPhoto(stories) {
  const index = stories.findIndex((story) => story.image);
  if (index === -1) return stories.shift();
  return stories.splice(index, 1)[0];
}

// Fills the bento slots in order. Big slots get stories with photos, so they don't look empty.
// Returns the cards' HTML and the stories left over for the list below.
function fillBento(stories) {
  const leftOver = [...stories];
  const cards = [];
  for (const size of BENTO_SLOTS) {
    if (leftOver.length === 0) break;
    if (size === "big") cards.push(bigCard(takeStoryWithPhoto(leftOver)));
    else cards.push(smallCard(leftOver.shift()));
  }
  return { cardsHtml: cards.join(""), leftOver };
}

function emptyMessage() {
  const text = state.allStories.length
    ? "No stories match. Try another section, clear the search or switch a source back on."
    : "Fetching the latest news…";
  return `<div class="empty">${text}</div>`;
}

// ---- drawing ----

// One button per news outlet: tap it to switch the outlet on or off.
function outletChip(outlet) {
  const storyCount = state.allStories.filter((story) => story.source === outlet.id).length;
  const isOn = !state.hiddenOutlets.has(outlet.id);
  return `<button aria-pressed="${isOn}" data-s="${esc(outlet.id)}">`
    + `<i class="dot" style="background:${esc(outlet.color)}"></i>${esc(outlet.name)}<small>${storyCount}</small>`
    + `</button>`;
}

export function renderChips() {
  const newsOutlets = state.outletList.filter((outlet) => outlet.kind === "news");
  $("chips").innerHTML = newsOutlets.map(outletChip).join("");
}

export function renderNews() {
  const stories = getVisibleStories();
  const { cardsHtml, leftOver } = fillBento(stories);
  $("bento").innerHTML = stories.length ? cardsHtml : emptyMessage();
  $("moreWrap").hidden = leftOver.length === 0;
  $("grid").innerHTML = leftOver.map(listRow).join("");
  const outletCount = new Set(stories.map((story) => story.source)).size;
  $("count").textContent = `${plural(stories.length, "story", "stories")} from ${plural(outletCount, "source", "sources")}`;
}
