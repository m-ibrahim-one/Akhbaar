// The quick-read panel: clicking a story (or a Community post) opens it in a
// side panel, so readers don't have to leave the site.

import { $, esc } from "./helpers.js";
import { getOutlet } from "./state.js";
import { pictureHtml, outletLine } from "./cards.js";
import { tagLinks } from "./cyber.js";

const CLOSE_ANIMATION_MS = 250; // how long the panel takes to slide out (see .reader in style.css)
const COPIED_MESSAGE_MS = 1800; // how long "Copied ✓" stays on the button

let lastFocus = null; // the element to give the keyboard focus back to when the panel closes

// ---- what goes inside the panel ----

// "Read full story on Dawn ↗" and "Copy link"
function storyButtons(story, outlet) {
  return `<div class="r-actions">`
    + `<a class="r-go" href="${esc(story.link)}" target="_blank" rel="noopener">Read full story on ${esc(outlet.name)} ↗</a>`
    + `<button class="r-copy" data-link="${esc(story.link)}">Copy link</button>`
    + `</div>`;
}

// "Pakistan · Business": the region, plus the story's category when it says something different.
function categoryLine(story, outlet) {
  const region = outlet.region || story.region;
  let text = esc(region);
  if (story.category && story.category !== region) text += " · " + esc(story.category);
  return `<p class="r-cat">${text}</p>`;
}

function newsPanel(story) {
  const outlet = getOutlet(story);
  const summary = story.summary ? esc(story.summary) : `${esc(outlet.name)} didn't include a summary for this story.`;
  const fromGoogle = story.via === "fallback" ? "Headline found through Google News. " : "";
  const credit = `Summary from ${esc(outlet.name)}'s feed. The full article and all rights belong to ${esc(outlet.name)}.`;
  return `${pictureHtml(story)}<div class="r-in">${outletLine(story)}
        ${categoryLine(story, outlet)}
        <h2 id="rTitle">${esc(story.title)}</h2>
        <p class="r-sum">${summary}</p>
        ${storyButtons(story, outlet)}
        <p class="r-note">${fromGoogle}${credit}</p></div>`;
}

// Cyber stories also get links to the Study pages of their threat tags.
function cyberPanel(story) {
  const outlet = getOutlet(story);
  const picture = story.image ? pictureHtml(story) : `<div class="r-band"></div>`;
  const summary = story.summary ? `<p class="r-sum">${esc(story.summary)}</p>` : "";
  const tags = tagLinks(story);
  const learnLinks = tags ? `<h3 class="r-h sm">Learn about it</h3>${tags}` : "";
  return `${picture}<div class="r-in">
      <div class="top">${outletLine(story)}</div>
      <h2 id="rTitle">${esc(story.title)}</h2>
      ${summary}
      ${learnLinks}
      ${storyButtons(story, outlet)}
      <p class="r-note">Summary from ${esc(outlet.name)}'s feed. The full article belongs to ${esc(outlet.name)}.</p></div>`;
}

// ---- opening and closing ----

// Only cyber stories have threat tags, so that is how the two kinds are told apart.
export function openStory(story) {
  if (!story) return;
  openPanel(story.tags ? cyberPanel(story) : newsPanel(story));
}

// Opens the panel with any HTML (news stories here, Community posts in community.js).
export function openPanel(html) {
  $("rBody").innerHTML = html;
  const alreadyOpen = !$("reader").hidden;
  if (!alreadyOpen) {
    lastFocus = document.activeElement;
    $("reader").hidden = false;
    $("scrim").hidden = false; // the dark layer behind the panel
    document.body.classList.add("reading"); // stops the page behind from scrolling
    requestAnimationFrame(() => $("reader").classList.add("open")); // next frame, so the slide-in animates
  }
  $("reader").scrollTop = 0;
  $("rClose").focus();
}

export function closePanel() {
  if ($("reader").hidden) return;
  $("reader").classList.remove("open");
  document.body.classList.remove("reading");
  $("scrim").hidden = true;
  setTimeout(() => { $("reader").hidden = true; }, CLOSE_ANIMATION_MS); // hide it after it has slid out
  lastFocus?.focus?.();
}

async function copyLink(button) {
  try {
    await navigator.clipboard.writeText(button.dataset.link);
    button.textContent = "Copied ✓";
  } catch {
    button.textContent = "Couldn't copy"; // e.g. the browser blocked the clipboard
  }
  setTimeout(() => { button.textContent = "Copy link"; }, COPIED_MESSAGE_MS);
}

// The panel's own buttons: close, tag links and "Copy link".
export function setupReader() {
  $("rClose").onclick = closePanel;
  $("scrim").onclick = closePanel; // clicking outside the panel closes it
  $("reader").addEventListener("click", (event) => {
    if (event.target.closest("[data-study]")) {
      closePanel(); // a tag link goes to its Study page
      return;
    }
    // Only "Copy link" has data-link. Community's Edit and Delete buttons share the
    // r-copy look but must not copy anything.
    const copyButton = event.target.closest(".r-copy[data-link]");
    if (copyButton) copyLink(copyButton);
  });
}
