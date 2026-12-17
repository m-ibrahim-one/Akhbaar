// The quick-read panel: clicking a story (or a Community post) opens it in a
// side panel, so readers don't have to leave the site.

import { $, esc } from "./helpers.js";
import { getOutlet } from "./state.js";
import { media, meta } from "./cards.js";
import { tagLinks } from "./cyber.js";

let lastFocus = null; // the element to give focus back to when the panel closes

function readerBody(s) {
  const o = getOutlet(s);
  if (!s.tags) { // main news (only cyber items have threat tags)
    return `${media(s)}<div class="r-in">${meta(s)}
        <p class="r-cat">${esc(o.region || s.region)}${s.category && s.category !== (o.region || s.region) ? " · " + esc(s.category) : ""}</p>
        <h2 id="rTitle">${esc(s.title)}</h2>
        <p class="r-sum">${s.summary ? esc(s.summary) : `${esc(o.name)} didn't include a summary for this story.`}</p>
        <div class="r-actions"><a class="r-go" href="${esc(s.link)}" target="_blank" rel="noopener">Read full story on ${esc(o.name)} ↗</a><button class="r-copy" data-link="${esc(s.link)}">Copy link</button></div>
        <p class="r-note">${s.via === "fallback" ? "Headline found through Google News. " : ""}Summary from ${esc(o.name)}'s feed. The full article and all rights belong to ${esc(o.name)}.</p></div>`;
  }
  // cyber items
  const tags = tagLinks(s);
  return `${s.image ? media(s) : `<div class="r-band"></div>`}<div class="r-in">
      <div class="top">${meta(s)}</div>
      <h2 id="rTitle">${esc(s.title)}</h2>
      ${s.summary ? `<p class="r-sum">${esc(s.summary)}</p>` : ""}
      ${tags ? `<h3 class="r-h sm">Learn about it</h3>${tags}` : ""}
      <div class="r-actions"><a class="r-go" href="${esc(s.link)}" target="_blank" rel="noopener">Read full story on ${esc(o.name)} ↗</a><button class="r-copy" data-link="${esc(s.link)}">Copy link</button></div>
      <p class="r-note">Summary from ${esc(o.name)}'s feed. The full article belongs to ${esc(o.name)}.</p></div>`;
}

export const openReader = (s) => s && openPanel(readerBody(s));

// Opens the panel with any HTML (news stories here, Community posts in community.js)
export function openPanel(html) {
  $("rBody").innerHTML = html;
  if (!$("reader").hidden) { $("reader").scrollTop = 0; $("rClose").focus(); return; }
  lastFocus = document.activeElement;
  $("reader").hidden = $("scrim").hidden = false;
  document.body.classList.add("reading");
  requestAnimationFrame(() => $("reader").classList.add("open"));
  $("reader").scrollTop = 0;
  $("rClose").focus();
}

export function closePanel() {
  if ($("reader").hidden) return;
  $("reader").classList.remove("open");
  document.body.classList.remove("reading");
  $("scrim").hidden = true;
  setTimeout(() => { $("reader").hidden = true; }, 250); // after the slide-out animation
  lastFocus?.focus?.();
}

// The panel's own buttons: close, tag links and "Copy link".
export function setupReader() {
  $("rClose").onclick = closePanel;
  $("scrim").onclick = closePanel;
  $("reader").addEventListener("click", async (e) => {
    if (e.target.closest("[data-study]")) return closePanel(); // tag link: go to its Study page
    // Only "Copy link" has data-link. Community's Edit and Delete buttons share the
    // r-copy look but must not copy anything.
    const c = e.target.closest(".r-copy[data-link]");
    if (c) {
      try { await navigator.clipboard.writeText(c.dataset.link); c.textContent = "Copied ✓"; }
      catch { c.textContent = "Couldn't copy"; }
      setTimeout(() => (c.textContent = "Copy link"), 1800);
    }
  });
}
