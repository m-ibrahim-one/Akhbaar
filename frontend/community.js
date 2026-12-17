// Community tab: sign up, log in, read posts, and create / edit / delete your own.
// Talks to the server's /api/auth and /api/posts routes (see backend/community/ on the server).
// Reading is public; the forms for writing appear after logging in.
{
  const { esc, ago, openPanel, closePanel } = window.AK; // shared helpers from app.js

  // ---- state ----
  let me = null;        // the logged-in user { id, name }, or null
  let posts = [];       // posts from the server
  let view = "all";     // "all" posts or only "mine"
  let form = null;      // which form is open: null, "login", "signup", "new", or a post being edited
  let message = "";     // error or info message shown at the top
  let q = "";           // the site's search box also filters posts
  let loading = false;
  let loadFailed = false; // true when the posts couldn't be loaded (e.g. the database is offline)
  const box = () => document.getElementById("communityView");

  // ---- talking to the server ----
  // Every request goes through here. If the server answers with an error status,
  // its { error: "..." } message is thrown so the page can show it.
  async function api(path, method = "GET", data) {
    let res;
    try {
      res = await fetch(path, {
        method,
        headers: data ? { "Content-Type": "application/json" } : {},
        body: data ? JSON.stringify(data) : undefined,
      });
    } catch {
      throw new Error("Couldn't reach the server. Check your connection.");
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || `Request failed (${res.status}).`);
    return json;
  }

  async function loadMe() {
    try { me = (await api("/api/auth/me")).user; } catch { me = null; }
  }

  async function loadPosts() {
    loading = true; render();
    try {
      const path = view === "mine" && me ? "/api/posts/mine" : "/api/posts";
      posts = (await api(path)).posts;
      message = "";
      loadFailed = false;
    } catch (err) {
      posts = [];
      message = err.message;
      loadFailed = true;
    }
    loading = false; render();
  }

  // ---- drawing ----
  const paragraphs = (text) => text.split(/\n+/).map((p) => `<p>${esc(p)}</p>`).join("");
  const excerpt = (text) => (text.length > 180 ? text.slice(0, 180).replace(/\s+\S*$/, "") + "…" : text);
  const when = (p) => `${ago(p.createdAt)}${p.editedAt ? ` · <span class="cm-upd" title="Edited ${esc(new Date(p.editedAt).toLocaleString("en-GB"))}">Updated</span>` : ""}`;
  const meta = (p) => `<div class="meta"><span class="src"><i class="dot cm-dot"></i>${esc(p.author.name)}</span><span class="sep">·</span><span>${when(p)}</span></div>`;
  const ownerButtons = (p) => (p.mine ? `<div class="cm-own"><button class="cm-btn" data-cm-edit="${esc(p.id)}">Edit</button><button class="cm-btn danger" data-cm-del="${esc(p.id)}">Delete</button></div>` : "");
  const picture = (p) => (p.imageUrl ? `<div class="media"><img src="${esc(p.imageUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-c="#171e19" data-n="Akhbaar"></div>` : "");

  function card(p) {
    return `<article class="card std cm-card" data-post="${esc(p.id)}" tabindex="0" role="button" aria-label="Read: ${esc(p.title)}">
      ${picture(p)}
      <div class="body">${meta(p)}<h3>${esc(p.title)}</h3><p class="sum">${esc(excerpt(p.body))}</p>${ownerButtons(p)}</div>
    </article>`;
  }

  function topBar() {
    const actions = me
      ? `<span class="cm-who">Logged in as <b>${esc(me.name)}</b></span>
         <button class="pill" data-cm-form="new">New post</button>
         <button class="cm-btn" data-cm-logout>Log out</button>`
      : `<button class="pill" data-cm-form="login">Log in</button>
         <button class="cm-btn" data-cm-form="signup">Sign up</button>`;
    const tabs = me
      ? `<div class="seg cm-seg" role="group" aria-label="Show"><button data-cm-view="all" aria-pressed="${view === "all"}">All posts</button><button data-cm-view="mine" aria-pressed="${view === "mine"}">My posts</button></div>`
      : "";
    return `<div class="cm-bar">
      <div class="cm-intro"><h3 class="display">Community</h3><p>${me ? "Write a post, or edit and delete yours under My posts." : "Posts from Akhbaar readers. Anyone can read. Log in to write your own."}</p></div>
      <div class="cm-actions">${actions}</div>
    </div>${tabs}`;
  }

  const field = (label, input) => `<label class="cm-field"><span>${label}</span>${input}</label>`;

  function formHtml() {
    if (form === "login") return `<form class="cm-form" data-cm-submit="login">
        <h4 class="display">Log in</h4>
        ${field("Email", `<input name="email" type="email" autocomplete="email" required>`)}
        ${field("Password", `<input name="password" type="password" autocomplete="current-password" required>`)}
        <div class="cm-row"><button class="btn-y" type="submit">Log in</button><button class="cm-btn" type="button" data-cm-cancel>Cancel</button></div>
        <p class="cm-switch">No account? <button type="button" class="cm-link" data-cm-form="signup">Sign up</button></p>
      </form>`;
    if (form === "signup") return `<form class="cm-form" data-cm-submit="signup">
        <h4 class="display">Create an account</h4>
        ${field("Name", `<input name="name" autocomplete="name" minlength="2" maxlength="40" required>`)}
        ${field("Email", `<input name="email" type="email" autocomplete="email" required>`)}
        ${field("Password <small>(at least 8 characters)</small>", `<input name="password" type="password" autocomplete="new-password" minlength="8" required>`)}
        <div class="cm-row"><button class="btn-y" type="submit">Sign up</button><button class="cm-btn" type="button" data-cm-cancel>Cancel</button></div>
        <p class="cm-switch">Already have an account? <button type="button" class="cm-link" data-cm-form="login">Log in</button></p>
      </form>`;
    // new post, or editing one (form is then the post object)
    const p = typeof form === "object" ? form : { title: "", body: "", imageUrl: "", sourceUrl: "" };
    const editing = typeof form === "object";
    return `<form class="cm-form wide" data-cm-submit="${editing ? "edit" : "new"}">
        <h4 class="display">${editing ? "Edit post" : "New post"}</h4>
        ${field("Title", `<input name="title" minlength="5" maxlength="150" required value="${esc(p.title)}">`)}
        ${field("Text", `<textarea name="body" minlength="20" maxlength="5000" rows="8" required>${esc(p.body)}</textarea>`)}
        ${field("Image link <small>(optional)</small>", `<input name="imageUrl" type="url" placeholder="https://…" value="${esc(p.imageUrl)}">`)}
        ${field("Source link <small>(optional: where the information came from)</small>", `<input name="sourceUrl" type="url" placeholder="https://…" value="${esc(p.sourceUrl)}">`)}
        <div class="cm-row"><button class="btn-y" type="submit">${editing ? "Save changes" : "Publish"}</button><button class="cm-btn" type="button" data-cm-cancel>Cancel</button></div>
      </form>`;
  }

  // What to show when there are no posts in the list.
  function emptyBox() {
    // The red message at the top already says Community is offline, so show nothing else.
    if (loadFailed) return "";
    if (q && posts.length) return `<div class="empty">No posts match your search.</div>`;

    let text = "No posts yet. Be the first to write one.";
    if (view === "mine") text = "You haven't posted anything yet.";

    // Logged-in readers get a button so they can start writing straight away.
    let button = "";
    if (me && !form) button = `<button class="pill" data-cm-form="new">Write your first post</button>`;

    return `<div class="empty cm-empty"><p>${text}</p>${button}</div>`;
  }

  function render() {
    const el = box();
    if (!el || el.hidden) return;
    const list = posts.filter((p) => !q || (p.title + " " + p.body).toLowerCase().includes(q.toLowerCase()));
    let content;
    if (loading && !posts.length) content = `<div class="empty">Loading posts…</div>`;
    else if (list.length) content = `<div class="cm-list">${list.map(card).join("")}</div>`;
    else content = emptyBox();

    el.innerHTML = topBar()
      + (message ? `<div class="cm-msg" role="alert">${esc(message)}</div>` : "")
      + (form ? formHtml() : "")
      + content;
    document.getElementById("count").textContent = `${list.length} ${list.length === 1 ? "post" : "posts"}${view === "mine" ? " · yours" : ""}`;
    if (form) el.querySelector(".cm-form input, .cm-form textarea")?.focus({ preventScroll: true });
  }

  // Full post in the quick-read panel
  function openPost(p) {
    openPanel(`${picture(p)}<div class="r-in">
      ${meta(p)}
      <p class="r-cat">Community post</p>
      <h2 id="rTitle">${esc(p.title)}</h2>
      <div class="r-sum cm-full">${paragraphs(p.body)}</div>
      <div class="r-actions">
        ${p.sourceUrl ? `<a class="r-go" href="${esc(p.sourceUrl)}" target="_blank" rel="noopener nofollow">View source ↗</a>` : ""}
        ${p.mine ? `<button class="r-copy" data-cm-edit="${esc(p.id)}">Edit</button><button class="r-copy cm-danger" data-cm-del="${esc(p.id)}">Delete</button>` : ""}
      </div>
      <p class="r-note">Written by ${esc(p.author.name)}, an Akhbaar reader. Community posts are not checked by Akhbaar.</p>
    </div>`);
  }

  // ---- actions ----
  const findPost = (id) => posts.find((p) => p.id === id);
  const toTop = () => box().scrollIntoView({ behavior: "smooth", block: "start" });
  const showForm = (f) => { form = f; message = ""; render(); toTop(); };

  async function remove(id) {
    if (!confirm("Delete this post? This can't be undone.")) return;
    try {
      await api(`/api/posts/${id}`, "DELETE");
      closePanel();
      posts = posts.filter((p) => p.id !== id);
      message = "";
    } catch (err) { message = err.message; }
    render();
  }

  // Form submit: send to the server, then update the page.
  async function submit(kind, formEl) {
    const data = Object.fromEntries(new FormData(formEl));
    const btn = formEl.querySelector("[type=submit]");
    btn.disabled = true;
    try {
      if (kind === "login" || kind === "signup") {
        me = (await api(`/api/auth/${kind}`, "POST", data)).user;
        form = null;
        await loadPosts(); // reload so my posts get their Edit/Delete buttons
        return;
      }
      if (kind === "new") {
        const { post } = await api("/api/posts", "POST", data);
        posts.unshift(post);
      } else { // edit
        const { post } = await api(`/api/posts/${form.id}`, "PUT", data);
        posts = posts.map((p) => (p.id === post.id ? post : p));
      }
      form = null; message = "";
      render();
      toTop(); // show the new / edited post
    } catch (err) {
      message = err.message;     // e.g. "Wrong email or password."
      if (/log in/i.test(err.message)) { me = null; form = "login"; } // session expired
      // keep what the user typed: re-render, then put the values back
      render();
      const again = box().querySelector(".cm-form");
      if (again) for (const [k, v] of Object.entries(data)) if (again.elements[k] && k !== "password") again.elements[k].value = v;
    } finally {
      btn.disabled = false;
    }
  }

  async function logout() {
    await api("/api/auth/logout", "POST").catch(() => {});
    me = null; view = "all"; form = null;
    await loadPosts();
  }

  // One click listener for the whole page (Community buttons can also be in the quick-read panel)
  document.addEventListener("click", (e) => {
    const b = (attr) => e.target.closest(`[${attr}]`);
    let t;
    if ((t = b("data-cm-form"))) return showForm(t.dataset.cmForm);
    if (b("data-cm-cancel")) { form = null; message = ""; return render(); }
    if (b("data-cm-logout")) return logout();
    if ((t = b("data-cm-view"))) { view = t.dataset.cmView; return loadPosts(); }
    if ((t = b("data-cm-edit"))) { closePanel(); return showForm({ ...findPost(t.dataset.cmEdit) }); }
    if ((t = b("data-cm-del"))) return remove(t.dataset.cmDel);
    if ((t = b("data-post")) && !e.target.closest("a, button")) openPost(findPost(t.dataset.post));
  });
  document.addEventListener("keydown", (e) => {
    const t = e.target.closest?.("[data-post]");
    if (t && (e.key === "Enter" || e.key === " ") && e.target === t) { e.preventDefault(); openPost(findPost(t.dataset.post)); }
  });
  document.addEventListener("submit", (e) => {
    const f = e.target.closest("[data-cm-submit]");
    if (f) { e.preventDefault(); submit(f.dataset.cmSubmit, f); }
  });

  // ---- used by app.js ----
  window.Community = {
    // the Community tab was opened: check who is logged in and load fresh posts
    async open(search) { q = search; render(); await loadMe(); await loadPosts(); },
    // the search box changed while Community is open
    search(search) { if (search !== q) { q = search; render(); } },
  };
}
