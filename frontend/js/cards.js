// The pieces every story card is built from (picture, outlet line, summary),
// shared by the news cards, the cyber cards and the quick-read panel.

import { esc, ago } from "./helpers.js";
import { getOutlet } from "./state.js";

// Thumbnails go through our server's /img proxy (see backend/news/imageProxy.js).
const imgUrl = (u) => "/img?u=" + encodeURIComponent(u);

// Photo, or a placeholder in the outlet's colour. If the photo fails to load,
// handleBrokenPictures swaps it for the same placeholder.
export function media(s) {
  const o = getOutlet(s);
  const inner = s.image
    ? `<img src="${esc(imgUrl(s.image))}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-c="${esc(o.color)}" data-n="${esc(o.name)}">`
    : `<div class="ph" style="--c:${esc(o.color)}">${esc(o.name)}</div>`;
  return `<div class="media">${inner}</div>`;
}
export const meta = (s) => `<div class="meta"><span class="src"><i class="dot" style="background:${esc(getOutlet(s).color)}"></i>${esc(getOutlet(s).name)}</span><span class="sep">·</span><span>${ago(s.publishedAt)}</span></div>`;
export const sum = (s) => (s.summary ? `<p class="sum">${esc(s.summary)}</p>` : "");
// Cards open the quick-read panel; they are buttons, not links out.
export const shell = (s, cls, inner) => `<article class="card ${cls}" data-id="${esc(s.id)}" tabindex="0" role="button" aria-label="Quick read: ${esc(s.title)}">${inner}</article>`;

// Broken thumbnail -> coloured placeholder. Error events don't bubble, so we
// listen in the capture phase (the "true" at the end).
export function handleBrokenPictures() {
  document.addEventListener("error", (e) => {
    const img = e.target;
    if (img.tagName !== "IMG" || !img.dataset.c) return;
    const ph = document.createElement("div");
    ph.className = "ph";
    ph.style.setProperty("--c", img.dataset.c);
    ph.textContent = img.dataset.n;
    img.replaceWith(ph);
  }, true);
}
