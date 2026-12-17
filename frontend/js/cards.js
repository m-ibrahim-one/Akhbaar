// The pieces every story card is built from (picture, outlet line, summary),
// shared by the news cards, the cyber cards and the quick-read panel.

import { esc, timeAgo } from "./helpers.js";
import { getOutlet } from "./state.js";

// Pictures are loaded through our server's /img route (see backend/news/imageProxy.js).
function imageUrl(link) {
  return "/img?u=" + encodeURIComponent(link);
}

// A box in the outlet's colour with its name, used when there is no photo.
function placeholderHtml(outlet) {
  return `<div class="ph" style="--c:${esc(outlet.color)}">${esc(outlet.name)}</div>`;
}

// The story's photo. data-c and data-n keep the outlet's colour and name, so
// handleBrokenPictures can draw the placeholder if the photo fails to load.
function photoHtml(story, outlet) {
  return `<img src="${esc(imageUrl(story.image))}" alt="" loading="lazy" decoding="async"`
    + ` referrerpolicy="no-referrer" data-c="${esc(outlet.color)}" data-n="${esc(outlet.name)}">`;
}

export function pictureHtml(story) {
  const outlet = getOutlet(story);
  const inner = story.image ? photoHtml(story, outlet) : placeholderHtml(outlet);
  return `<div class="media">${inner}</div>`;
}

// "● Dawn · 5 min ago"
export function outletLine(story) {
  const outlet = getOutlet(story);
  return `<div class="meta">`
    + `<span class="src"><i class="dot" style="background:${esc(outlet.color)}"></i>${esc(outlet.name)}</span>`
    + `<span class="sep">·</span><span>${timeAgo(story.publishedAt)}</span>`
    + `</div>`;
}

export function summaryHtml(story) {
  if (!story.summary) return "";
  return `<p class="sum">${esc(story.summary)}</p>`;
}

// The outside of every card. Cards open the quick-read panel, so they act as
// buttons (role, tabindex) instead of links to other sites.
export function cardHtml(story, kind, inner) {
  return `<article class="card ${kind}" data-id="${esc(story.id)}" tabindex="0" role="button"`
    + ` aria-label="Quick read: ${esc(story.title)}">${inner}</article>`;
}

// If a photo fails to load, swap it for the coloured placeholder.
// Error events don't bubble up, so we listen in the capture phase (the "true").
export function handleBrokenPictures() {
  document.addEventListener("error", (event) => {
    const image = event.target;
    if (image.tagName !== "IMG" || !image.dataset.c) return; // only story photos
    const placeholder = document.createElement("div");
    placeholder.className = "ph";
    placeholder.style.setProperty("--c", image.dataset.c);
    placeholder.textContent = image.dataset.n;
    image.replaceWith(placeholder);
  }, true);
}
