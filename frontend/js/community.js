// Community tab: sign up, log in, read posts, and create, edit or delete your own.
// Talks to the server's /api/auth and /api/posts routes through api.js.
// Reading is public; the forms for writing appear after logging in.

import { esc, timeAgo, plural } from "./helpers.js";
import { openPanel, closePanel } from "./reader.js";
import * as api from "./api.js";

const SHORT_TEXT_LENGTH = 180; // characters of a post shown on its card
const EMPTY_POST = { title: "", body: "", imageUrl: "", sourceUrl: "" };

let currentUser = null;  // the logged-in user { id, name }, or null
let posts = [];          // posts from the server
let listView = "all";    // "all" posts, or only "mine"
let openForm = null;     // which form is open: null, "login", "signup", "new", or the post being edited
let message = "";        // error message shown at the top
let searchText = "";     // the site's search box also filters posts
let isLoading = false;
let loadFailed = false;  // true when the posts couldn't be loaded (e.g. the database is offline)

function communityBox() {
  return document.getElementById("communityView");
}

// ---- talking to the server ----

async function loadCurrentUser() {
  try {
    currentUser = (await api.getCurrentUser()).user;
  } catch {
    currentUser = null;
  }
}

async function loadPosts() {
  isLoading = true;
  render();
  try {
    const onlyMine = listView === "mine" && currentUser !== null;
    posts = (await api.getPosts(onlyMine)).posts;
    message = "";
    loadFailed = false;
  } catch (err) {
    posts = [];
    message = err.message;
    loadFailed = true;
  }
  isLoading = false;
  render();
}

// ---- post cards ----

// Each line of the post becomes its own paragraph.
function paragraphs(text) {
  return text.split(/\n+/).map((line) => `<p>${esc(line)}</p>`).join("");
}

// The first 180 characters, cut at the end of a word.
function shortText(text) {
  if (text.length <= SHORT_TEXT_LENGTH) return text;
  return text.slice(0, SHORT_TEXT_LENGTH).replace(/\s+\S*$/, "") + "…";
}

// "5 min ago", plus a yellow "Updated" label if the post was edited.
function postTime(post) {
  const time = timeAgo(post.createdAt);
  if (!post.editedAt) return time;
  const editedOn = new Date(post.editedAt).toLocaleString("en-GB");
  return `${time} · <span class="cm-upd" title="Edited ${esc(editedOn)}">Updated</span>`;
}

function authorLine(post) {
  return `<div class="meta"><span class="src"><i class="dot cm-dot"></i>${esc(post.author.name)}</span>`
    + `<span class="sep">·</span><span>${postTime(post)}</span></div>`;
}

// Edit and Delete appear only on the reader's own posts (the server sends "mine").
function ownerButtons(post) {
  if (!post.mine) return "";
  return `<div class="cm-own"><button class="cm-btn" data-cm-edit="${esc(post.id)}">Edit</button>`
    + `<button class="cm-btn danger" data-cm-del="${esc(post.id)}">Delete</button></div>`;
}

function postPicture(post) {
  if (!post.imageUrl) return "";
  return `<div class="media"><img src="${esc(post.imageUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer"`
    + ` data-c="#171e19" data-n="Akhbaar"></div>`;
}

function postCard(post) {
  const text = `${authorLine(post)}<h3>${esc(post.title)}</h3><p class="sum">${esc(shortText(post.body))}</p>`;
  const label = `Read: ${esc(post.title)}`;
  return `<article class="card std cm-card" data-post="${esc(post.id)}" tabindex="0" role="button" aria-label="${label}">
    ${postPicture(post)}
    <div class="body">${text}${ownerButtons(post)}</div>
  </article>`;
}

// ---- the bar at the top ----

function accountButtons() {
  if (currentUser) {
    return `<span class="cm-who">Logged in as <b>${esc(currentUser.name)}</b></span>
       <button class="pill" data-cm-form="new">New post</button>
       <button class="cm-btn" data-cm-logout>Log out</button>`;
  }
  return `<button class="pill" data-cm-form="login">Log in</button>
       <button class="cm-btn" data-cm-form="signup">Sign up</button>`;
}

// "All posts | My posts", only for logged-in readers.
function viewSwitch() {
  if (!currentUser) return "";
  return `<div class="seg cm-seg" role="group" aria-label="Show">`
    + `<button data-cm-view="all" aria-pressed="${listView === "all"}">All posts</button>`
    + `<button data-cm-view="mine" aria-pressed="${listView === "mine"}">My posts</button></div>`;
}

function topBar() {
  const intro = currentUser
    ? "Write a post, or edit and delete yours under My posts."
    : "Posts from Akhbaar readers. Anyone can read. Log in to write your own.";
  return `<div class="cm-bar">
    <div class="cm-intro"><h3 class="display">Community</h3><p>${intro}</p></div>
    <div class="cm-actions">${accountButtons()}</div>
  </div>${viewSwitch()}`;
}

// ---- forms ----

function field(label, input) {
  return `<label class="cm-field"><span>${label}</span>${input}</label>`;
}

function formButtons(submitText) {
  return `<div class="cm-row"><button class="btn-y" type="submit">${submitText}</button>`
    + `<button class="cm-btn" type="button" data-cm-cancel>Cancel</button></div>`;
}

function loginForm() {
  return `<form class="cm-form" data-cm-submit="login">
      <h4 class="display">Log in</h4>
      ${field("Email", `<input name="email" type="email" autocomplete="email" required>`)}
      ${field("Password", `<input name="password" type="password" autocomplete="current-password" required>`)}
      ${formButtons("Log in")}
      <p class="cm-switch">No account? <button type="button" class="cm-link" data-cm-form="signup">Sign up</button></p>
    </form>`;
}

function signupForm() {
  return `<form class="cm-form" data-cm-submit="signup">
      <h4 class="display">Create an account</h4>
      ${field("Name", `<input name="name" autocomplete="name" minlength="2" maxlength="40" required>`)}
      ${field("Email", `<input name="email" type="email" autocomplete="email" required>`)}
      ${field("Password <small>(at least 8 characters)</small>",
    `<input name="password" type="password" autocomplete="new-password" minlength="8" required>`)}
      ${formButtons("Sign up")}
      <p class="cm-switch">Already have an account? <button type="button" class="cm-link" data-cm-form="login">Log in</button></p>
    </form>`;
}

// The form for a new post, or for editing one (then it is filled with the post).
function postForm(post, isEditing) {
  return `<form class="cm-form wide" data-cm-submit="${isEditing ? "edit" : "new"}">
      <h4 class="display">${isEditing ? "Edit post" : "New post"}</h4>
      ${field("Title", `<input name="title" minlength="5" maxlength="150" required value="${esc(post.title)}">`)}
      ${field("Text", `<textarea name="body" minlength="20" maxlength="5000" rows="8" required>${esc(post.body)}</textarea>`)}
      ${field("Image link <small>(optional)</small>",
    `<input name="imageUrl" type="url" placeholder="https://…" value="${esc(post.imageUrl)}">`)}
      ${field("Source link <small>(optional: where the information came from)</small>",
    `<input name="sourceUrl" type="url" placeholder="https://…" value="${esc(post.sourceUrl)}">`)}
      ${formButtons(isEditing ? "Save changes" : "Publish")}
    </form>`;
}

function formHtml() {
  if (openForm === "login") return loginForm();
  if (openForm === "signup") return signupForm();
  if (openForm === "new") return postForm(EMPTY_POST, false);
  return postForm(openForm, true); // openForm is the post being edited
}

// ---- drawing ----

// What to show when there are no posts in the list.
function emptyBox() {
  // The red message at the top already says Community is offline, so show nothing else.
  if (loadFailed) return "";
  if (searchText && posts.length) return `<div class="empty">No posts match your search.</div>`;

  let text = "No posts yet. Be the first to write one.";
  if (listView === "mine") text = "You haven't posted anything yet.";

  // Logged-in readers get a button so they can start writing straight away.
  let button = "";
  if (currentUser && !openForm) button = `<button class="pill" data-cm-form="new">Write your first post</button>`;

  return `<div class="empty cm-empty"><p>${text}</p>${button}</div>`;
}

function getMatchingPosts() {
  if (!searchText) return posts;
  const words = searchText.toLowerCase();
  return posts.filter((post) => (post.title + " " + post.body).toLowerCase().includes(words));
}

function postList(matchingPosts) {
  if (isLoading && posts.length === 0) return `<div class="empty">Loading posts…</div>`;
  if (matchingPosts.length) return `<div class="cm-list">${matchingPosts.map(postCard).join("")}</div>`;
  return emptyBox();
}

function render() {
  const box = communityBox();
  if (!box || box.hidden) return; // only draw while the Community tab is open
  const matchingPosts = getMatchingPosts();
  const messageBox = message ? `<div class="cm-msg" role="alert">${esc(message)}</div>` : "";
  const form = openForm ? formHtml() : "";
  box.innerHTML = topBar() + messageBox + form + postList(matchingPosts);

  let count = plural(matchingPosts.length, "post", "posts");
  if (listView === "mine") count += " · yours";
  document.getElementById("count").textContent = count;
  if (openForm) box.querySelector(".cm-form input, .cm-form textarea")?.focus({ preventScroll: true });
}

// The whole post in the quick-read panel.
function openPost(post) {
  const sourceLink = post.sourceUrl
    ? `<a class="r-go" href="${esc(post.sourceUrl)}" target="_blank" rel="noopener nofollow">View source ↗</a>`
    : "";
  const ownerLinks = post.mine
    ? `<button class="r-copy" data-cm-edit="${esc(post.id)}">Edit</button>`
      + `<button class="r-copy cm-danger" data-cm-del="${esc(post.id)}">Delete</button>`
    : "";
  openPanel(`${postPicture(post)}<div class="r-in">
    ${authorLine(post)}
    <p class="r-cat">Community post</p>
    <h2 id="rTitle">${esc(post.title)}</h2>
    <div class="r-sum cm-full">${paragraphs(post.body)}</div>
    <div class="r-actions">
      ${sourceLink}
      ${ownerLinks}
    </div>
    <p class="r-note">Written by ${esc(post.author.name)}, an Akhbaar reader. Community posts are not checked by Akhbaar.</p>
  </div>`);
}

// ---- actions ----

function findPost(id) {
  return posts.find((post) => post.id === id);
}

function scrollToTop() {
  communityBox().scrollIntoView({ behavior: "smooth", block: "start" });
}

function showForm(which) {
  openForm = which;
  message = "";
  render();
  scrollToTop();
}

function cancelForm() {
  openForm = null;
  message = "";
  render();
}

async function removePost(id) {
  if (!confirm("Delete this post? This can't be undone.")) return;
  try {
    await api.deletePost(id);
    closePanel();
    posts = posts.filter((post) => post.id !== id);
    message = "";
  } catch (err) {
    message = err.message;
  }
  render();
}

async function sendAccountForm(kind, data) {
  const answer = kind === "login" ? await api.logIn(data) : await api.signUp(data);
  currentUser = answer.user;
  openForm = null;
  await loadPosts(); // reload, so my posts get their Edit and Delete buttons
}

async function sendPostForm(kind, data) {
  if (kind === "new") {
    const { post } = await api.createPost(data);
    posts.unshift(post); // newest first
  } else {
    const { post } = await api.updatePost(openForm.id, data);
    posts = posts.map((oldPost) => (oldPost.id === post.id ? post : oldPost));
  }
  openForm = null;
  message = "";
  render();
  scrollToTop(); // show the new or edited post
}

// After an error the form is drawn again, so put back what the reader typed
// (except the password).
function restoreTypedValues(data) {
  const form = communityBox().querySelector(".cm-form");
  if (!form) return;
  for (const [name, value] of Object.entries(data)) {
    if (name !== "password" && form.elements[name]) form.elements[name].value = value;
  }
}

function showFormError(err, data) {
  message = err.message; // e.g. "Wrong email or password."
  if (/log in/i.test(err.message)) { // the login has expired: ask the reader to log in again
    currentUser = null;
    openForm = "login";
  }
  render();
  restoreTypedValues(data);
}

// Sends a form to the server, then updates the page.
async function submitForm(kind, formElement) {
  const data = Object.fromEntries(new FormData(formElement));
  const button = formElement.querySelector("[type=submit]");
  button.disabled = true; // stops a double click from sending the form twice
  try {
    if (kind === "login" || kind === "signup") await sendAccountForm(kind, data);
    else await sendPostForm(kind, data);
  } catch (err) {
    showFormError(err, data);
  } finally {
    button.disabled = false;
  }
}

async function logout() {
  await api.logOut().catch(() => {}); // even if this fails, show the page as logged out
  currentUser = null;
  listView = "all";
  openForm = null;
  await loadPosts();
}

// ---- clicks, keys and form submits ----

// One click listener for all Community buttons (some are inside the quick-read panel).
function handleClick(event) {
  const clicked = (attribute) => event.target.closest(`[${attribute}]`);
  const formButton = clicked("data-cm-form");
  if (formButton) return showForm(formButton.dataset.cmForm);
  if (clicked("data-cm-cancel")) return cancelForm();
  if (clicked("data-cm-logout")) return logout();
  const viewButton = clicked("data-cm-view");
  if (viewButton) {
    listView = viewButton.dataset.cmView;
    return loadPosts();
  }
  const editButton = clicked("data-cm-edit");
  if (editButton) {
    closePanel();
    return showForm({ ...findPost(editButton.dataset.cmEdit) }); // a copy, so cancelling changes nothing
  }
  const deleteButton = clicked("data-cm-del");
  if (deleteButton) return removePost(deleteButton.dataset.cmDel);
  const card = clicked("data-post");
  if (card && !event.target.closest("a, button")) openPost(findPost(card.dataset.post));
}

// Enter or Space on a focused post card opens it, like a click.
function handleKey(event) {
  const card = event.target.closest?.("[data-post]");
  if (!card || event.target !== card) return;
  if (event.key !== "Enter" && event.key !== " ") return;
  event.preventDefault();
  openPost(findPost(card.dataset.post));
}

function handleSubmit(event) {
  const form = event.target.closest("[data-cm-submit]");
  if (!form) return;
  event.preventDefault(); // we send the form with fetch instead of reloading the page
  submitForm(form.dataset.cmSubmit, form);
}

// ---- used by main.js ----

// The Community tab was opened: check who is logged in and load fresh posts.
export async function openCommunity(search) {
  searchText = search;
  render();
  await loadCurrentUser();
  await loadPosts();
}

// The search box changed while Community is open.
export function searchCommunity(search) {
  if (search === searchText) return;
  searchText = search;
  render();
}

export function setupCommunity() {
  document.addEventListener("click", handleClick);
  document.addEventListener("keydown", handleKey);
  document.addEventListener("submit", handleSubmit);
}
