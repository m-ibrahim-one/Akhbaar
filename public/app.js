// Akhbaar frontend: asks OUR server for stories and draws the page.
// It never contacts the news sites directly (browsers block that: CORS).
{
  const TABS = ["All", "Pakistan", "World", "Tech", "Cyber", "Community"];
  const POLL_MS = 2 * 60 * 1000;   // ask the server for news every 2 minutes
  const CYCLE_S = 25 * 60;         // the server's refresh cycle, for the countdown ring
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));

  // Cyber card labels and tag names (tag ids come from the server, see tags.js)
  const LABEL = { news: "News", advisory: "Advisory", ransom: "Ransomware claim", kev: "Exploited bug" };
  const TAGS = ["ransomware", "phishing", "data-breach", "vulnerability", "malware", "scam"];
  const TAG_NAME = Object.fromEntries(TAGS.map((t) => [t, window.STUDY[t].name]));

  // ---- state ----
  let SRC = {}, srcList = [];      // sources from /api/sources (news + cyber)
  let all = [];                    // main news stories
  let cyAll = [];                  // cyber items
  let byId = new Map();            // id -> story or cyber item
  let related = new Map();         // story id -> stories from OTHER outlets on the same topic
  let tab = "All", q = "", shownTab = "";
  let cyRegion = "Pakistan", cyTag = "";
  let rlConfigured = true;
  const off = new Set();           // news sources the reader has switched off
  let nextRefresh = null, lastSeen = null, pending = null, waiting = false;

  // ---- small helpers ----
  function ago(iso) {
    const m = Math.round((Date.now() - new Date(iso)) / 60000);
    if (m < 1) return "just now";
    if (m < 60) return `${m} min ago`;
    const h = Math.round(m / 60);
    if (h < 24) return `${h} h ago`;
    if (h < 48) return "yesterday";
    return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  }
  const hhmm = (iso) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const day = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const src = (s) => SRC[s.source] || { name: s.source, color: "#272727", region: "" };
  // Thumbnails go through our server's /img proxy (see server.js).
  const imgUrl = (u) => (window.AKHBAAR_DIRECT_IMG ? u : "/img?u=" + encodeURIComponent(u));
  const matchesQuery = (s) => !q || (s.title + " " + (s.summary || "")).toLowerCase().includes(q.toLowerCase());

  // ---- "same story, other outlets" -------------------------------------------
  // Two stories from different outlets count as the same story when their
  // headline + summary share at least 3 RARE words (words that appear in only a
  // handful of today's stories, like "PTI", "PPP", "Dar"). Common words like
  // "Pakistan" or "government" appear everywhere, so they don't count.
  const STOP = new Set("about after again also amid among and are back been before being but can could did does for from had has have her his how into its just more most new not now off one only our out over said says than that the their them then there these they this those through to under until upon very was were what when where which while who why will with would year years your".split(" "));
  const words = (t) => new Set(t.toLowerCase().replace(/[’']/g, "").split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w)));
  function buildRelated() {
    const W = all.map((s) => words(s.title + " " + (s.summary || "")));
    const df = new Map();
    for (const set of W) for (const w of set) df.set(w, (df.get(w) || 0) + 1);
    const rareMax = Math.max(6, Math.round(all.length * 0.05)); // a big story can be on every outlet, so allow a few
    related = new Map(all.map((s) => [s.id, []]));
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      if (all[i].source === all[j].source) continue;
      let shared = 0;
      for (const w of W[i]) if (W[j].has(w) && df.get(w) <= rareMax) shared++;
      if (shared >= 3) { related.get(all[i].id).push(all[j]); related.get(all[j].id).push(all[i]); }
    }
  }

  // ---- shared card pieces ----
  // Photo, or a placeholder in the outlet's colour. If the photo fails to load,
  // the error listener at the bottom swaps it for the same placeholder.
  function media(s) {
    const o = src(s);
    const inner = s.image
      ? `<img src="${esc(imgUrl(s.image))}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-c="${esc(o.color)}" data-n="${esc(o.name)}">`
      : `<div class="ph" style="--c:${esc(o.color)}">${esc(o.name)}</div>`;
    return `<div class="media">${inner}</div>`;
  }
  const meta = (s) => `<div class="meta"><span class="src"><i class="dot" style="background:${esc(src(s).color)}"></i>${esc(src(s).name)}</span><span class="sep">·</span><span>${ago(s.publishedAt)}</span></div>`;
  const sum = (s) => (s.summary ? `<p class="sum">${esc(s.summary)}</p>` : "");
  // Cards open the quick-read panel; they are buttons, not links out.
  const shell = (s, cls, inner) => `<article class="card ${cls}" data-id="${esc(s.id)}" tabindex="0" role="button" aria-label="Quick read: ${esc(s.title)}">${inner}</article>`;

  // ---- main news cards ----
  function foot(s) {
    const n = related.get(s.id)?.length || 0;
    return `<div class="foot-row"><span class="cat">${esc(s.category)}</span>${n ? `<span class="also">+${n} ${n === 1 ? "outlet" : "outlets"}</span>` : ""}<span class="qr">Quick read</span></div>`;
  }
  const bigCard = (s) => shell(s, "big span2", `${media(s)}<div class="shade"></div><div class="body">${meta(s)}<h3>${esc(s.title)}</h3>${sum(s)}${foot(s)}</div>`);
  const stdCard = (s) => shell(s, "std", `${media(s)}<div class="body">${meta(s)}<h3>${esc(s.title)}</h3>${sum(s)}${foot(s)}</div>`);
  const listRow = (s) => shell(s, "row", `${media(s)}<div class="body">${meta(s)}<h3>${esc(s.title)}</h3>${sum(s)}</div>`);

  // ---- cyber cards: one shape per type ----
  const label = (s) => `<span class="lbl lbl-${s.type}">${LABEL[s.type]}</span>`;
  const tagLinks = (s) => (s.tags.length ? `<div class="tags">${s.tags.map((t) => `<a class="tag" href="#study-${t}" data-study="${t}">${esc(TAG_NAME[t])}</a>`).join("")}</div>` : "");
  // News and advisories share one card shape, so the grid stays even.
  // Advisories have no photo, so they get a yellow "Advisory No 29" panel in its place.
  function cyCard(s) {
    const pic = s.type === "advisory"
      ? `<div class="media adv-media"><span>PKCERT</span><b>Advisory No ${s.extra.number}</b></div>`
      : media(s);
    return shell(s, "cy std", `${pic}<div class="body"><div class="top">${label(s)}${meta(s)}</div><h3>${esc(s.title)}</h3>${sum(s)}${tagLinks(s)}</div>`);
  }
  // Ransomware claims and exploited bugs are data, not articles: compact rows.
  const claimRow = (s) => shell(s, "dr", `<span class="lbl lbl-ransom">Ransomware claim</span><span class="dr-main"><b>${esc(s.extra.group)}</b><span>${esc(s.extra.sector)} · ${esc(s.extra.country)}</span></span><span class="dr-when">${ago(s.publishedAt)}</span>`);
  const bugRow = (s) => shell(s, "dr", `<span class="lbl lbl-kev">Exploited bug</span><span class="dr-main"><b>${esc(s.title)}</b><span><code>${esc(s.extra.cve)}</code> · ${esc(s.extra.vendor)}</span></span><span class="dr-when">${ago(s.publishedAt)}</span>`);
  const block = (title, note, list, rowFn) => (list.length
    ? `<section class="cy-block"><div class="cy-bh"><h3 class="display">${title}</h3><span>${note}</span></div><div class="cy-rows">${list.slice(0, 12).map(rowFn).join("")}</div></section>` : "");

  // ---- what the reader currently wants to see ----
  // Pakistan / World follow the OUTLET's region (so World = BBC + Al Jazeera only);
  // Tech follows each story's own region.
  function visible() {
    return all.filter((s) => !off.has(s.source) &&
      (tab === "All" || (tab === "Pakistan" || tab === "World" ? src(s).region === tab : s.region === tab)) &&
      matchesQuery(s));
  }
  const cyVisible = () => cyAll.filter((s) => s.region === cyRegion && (!cyTag || s.tags.includes(cyTag)) && matchesQuery(s));

  // ---- draw everything ----
  function render() {
    $("tabs").innerHTML = TABS.map((t) => `<button aria-pressed="${t === tab}" data-t="${t}">${t === "All" ? "Top stories" : t}</button>`).join("");
    document.querySelectorAll(".nav-links a[data-t], .menu a[data-t]").forEach((a) => a.setAttribute("aria-current", a.dataset.t === tab));
    const newsSrc = srcList.filter((o) => o.kind === "news");
    $("chips").innerHTML = newsSrc.map((o) => `<button aria-pressed="${!off.has(o.id)}" data-s="${esc(o.id)}"><i class="dot" style="background:${esc(o.color)}"></i>${esc(o.name)}<small>${all.filter((s) => s.source === o.id).length}</small></button>`).join("");

    const cyberOn = tab === "Cyber", communityOn = tab === "Community";
    $("cyberView").hidden = !cyberOn;
    $("communityView").hidden = !communityOn;
    $("bento").hidden = cyberOn || communityOn;
    if (communityOn) {
      $("moreWrap").hidden = true;
      // Community draws itself (community.js). Load fresh posts only when the tab is opened.
      if (shownTab !== "Community") window.Community.open(q); else window.Community.search(q);
    }
    else if (cyberOn) { $("moreWrap").hidden = true; renderCyber(); }
    else renderNews();
    shownTab = tab;

    $("qChip").hidden = !q;
    $("qChip").textContent = `Search: “${q}” ✕`;
    renderStatus();
  }

  function renderNews() {
    // Bento: [big][std] / [std][big] / [std][std][std]. Big slots prefer stories with photos.
    const L = visible();
    const rest = [...L];
    const take = () => rest.shift();
    const takePhoto = () => { const i = rest.findIndex((s) => s.image); return i >= 0 ? rest.splice(i, 1)[0] : rest.shift(); };
    const slots = [["big", takePhoto()], ["std", take()], ["std", take()], ["big", takePhoto()], ["std", take()], ["std", take()], ["std", take()]];
    $("bento").innerHTML = L.length
      ? slots.filter(([, s]) => s).map(([k, s]) => (k === "big" ? bigCard(s) : stdCard(s))).join("")
      : `<div class="empty">${all.length ? "No stories match. Try another section, clear the search or switch a source back on." : "Fetching the latest news…"}</div>`;
    $("moreWrap").hidden = !rest.length;
    $("grid").innerHTML = rest.map(listRow).join("");
    const ns = new Set(L.map((s) => s.source)).size;
    $("count").textContent = `${L.length} ${L.length === 1 ? "story" : "stories"} from ${ns} ${ns === 1 ? "source" : "sources"}`;
  }

  function renderCyber() {
    document.querySelectorAll("#cyRegion button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.cr === cyRegion));
    const inRegion = cyAll.filter((s) => s.region === cyRegion);
    $("cyTags").innerHTML = [["", "All threats"], ...TAGS.map((t) => [t, TAG_NAME[t]])]
      .map(([t, n]) => `<button data-ct="${t}" aria-pressed="${cyTag === t}">${esc(n)}${t ? `<small>${inRegion.filter((s) => s.tags.includes(t)).length}</small>` : ""}</button>`).join("");
    const L = cyVisible();
    const note = !rlConfigured ? `<div class="cy-note">Ransomware claims are off: add a free ransomware.live key to <code>.env</code> (see README).</div>` : "";
    const stories = L.filter((s) => s.type === "news" || s.type === "advisory");
    const claims = L.filter((s) => s.type === "ransom");
    const bugs = L.filter((s) => s.type === "kev");
    const blocks = block("Ransomware claims", "Source: Ransomware.live · unverified claims, no victim names", claims, claimRow)
                 + block("Exploited bugs", "From CISA's Known Exploited Vulnerabilities catalog", bugs, bugRow);
    $("cyGrid").innerHTML = note
      + (stories.length ? `<div class="cy-cards">${stories.map(cyCard).join("")}</div>` : "")
      + (blocks ? `<div class="cy-data">${blocks}</div>` : "")
      + (L.length ? "" : `<div class="empty">${cyAll.length ? "Nothing matches this filter yet." : "Fetching the cyber desk…"}</div>`);
    $("count").textContent = `${L.length} ${L.length === 1 ? "item" : "items"} · ${cyRegion}${cyTag ? " · " + TAG_NAME[cyTag] : ""}`;
    $("learn").innerHTML = TAGS.map((t) => `<a class="learn-tile" href="#study-${t}" data-study="${t}"><span class="lt-name">${esc(TAG_NAME[t])}</span><span class="lt-line">${esc(window.STUDY[t].line)}</span><span class="lt-go">Study →</span></a>`).join("");
    $("cyCredit").innerHTML = `Ransomware claims: Source: <a href="https://www.ransomware.live" target="_blank" rel="noopener">Ransomware.live</a>. Exploited bugs: <a href="https://www.cisa.gov/known-exploited-vulnerabilities-catalog" target="_blank" rel="noopener">CISA KEV catalog</a>. Advisories: <a href="https://pkcert.gov.pk/advisories" target="_blank" rel="noopener">PKCERT</a>.`;
  }

  function renderStatus() {
    $("srcRows").innerHTML = srcList.map((o) => `<tr>
      <td data-l="Outlet"><i class="dot" style="background:${esc(o.color)}"></i> ${esc(o.name)}</td>
      <td data-l="Section">${o.kind === "cyber" ? "Cyber · " + esc(o.region) : "News"}</td>
      <td data-l="Feed"><code>${esc(o.url.replace(/^https?:\/\//, ""))}</code></td>
      <td data-l="Items" class="n">${o.count ?? "–"}</td>
      <td data-l="Status">${o.ok === true ? `<span class="ok">● Live${o.via === "fallback" ? " (via Google News)" : ""}</span>` : o.ok === false ? `<span class="bad" title="${esc(o.error)}">● ${/API key/i.test(o.error || "") ? "Needs key" : "Failed"}</span>` : "Waiting"}</td></tr>`).join("");
    const live = srcList.filter((o) => o.ok).length;
    if (srcList.length) $("badge").textContent = `Live · ${live} of ${srcList.length} sources online${lastSeen ? " · updated " + hhmm(lastSeen) : ""}`;
  }

  // ---- Study pages (#study-ransomware, #study-phishing, ...) -----------------------
  function renderStudy(t) {
    const d = window.STUDY[t];
    const latest = (region) => {
      const L = cyAll.filter((s) => s.region === region && s.tags.includes(t)).slice(0, 6);
      return L.length
        ? `<ul class="st-list">${L.map((s) => `<li><button data-open="${esc(s.id)}"><span class="lbl lbl-${s.type}">${LABEL[s.type]}</span><span class="t">${esc(s.title)}</span><span class="m">${esc(src(s).name)} · ${ago(s.publishedAt)}</span></button></li>`).join("")}</ul>`
        : `<p class="st-empty">No ${region === "Pakistan" ? "Pakistani" : "world"} stories tagged ${esc(d.name)} right now.</p>`;
    };
    $("study").innerHTML = `
      <div class="wrap st-wrap">
        <a class="st-back" href="#news" data-t="Cyber">← Back to Cyber</a>
        <p class="eyebrow st-eye">Study</p>
        <h1 class="display st-h">${esc(d.name)}</h1>
        <p class="st-line">${esc(d.line)}</p>
        <nav class="st-toc scroll" aria-label="On this page"><a href="#st-what">What it is</a><a href="#st-how">How it works</a><a href="#st-signs">Warning signs</a><a href="#st-protect">Protect yourself</a><a href="#st-latest">Latest stories</a></nav>

        <section id="st-what" class="st-sec"><h2 class="display">What it is</h2><p class="st-p">${esc(d.what)}</p></section>
        <section id="st-how" class="st-sec"><h2 class="display">How it works</h2>
          <ol class="st-steps">${d.how.map(([h, p], i) => `<li><span class="n">${String(i + 1).padStart(2, "0")}</span><div><h3>${esc(h)}</h3><p>${esc(p)}</p></div></li>`).join("")}</ol></section>
        <section id="st-signs" class="st-sec"><h2 class="display">Warning signs</h2>
          <ul class="st-bul is-warn">${d.signs.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></section>
        <section id="st-protect" class="st-sec"><h2 class="display">Protect yourself</h2>
          <ul class="st-bul is-ok">${d.protect.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
          <div class="st-report"><h3 class="display">Report it in Pakistan</h3>${window.REPORT.map(([k, v]) => `<p><b>${esc(k)}:</b> ${esc(v)}</p>`).join("")}</div></section>
        <section id="st-latest" class="st-sec"><h2 class="display">Latest ${esc(d.name.toLowerCase())} stories</h2>
          <div class="st-cols"><div><h3 class="st-col-h">Pakistan</h3>${latest("Pakistan")}</div><div><h3 class="st-col-h">World</h3>${latest("World")}</div></div></section>

        <div class="st-more"><span>Other threats</span>${TAGS.filter((x) => x !== t).map((x) => `<a class="tag" href="#study-${x}">${esc(TAG_NAME[x])}</a>`).join("")}</div>
      </div>`;
  }

  // Hash routing: #study-<tag> shows a Study page, anything else shows the site.
  function route() {
    const m = location.hash.match(/^#study-([a-z-]+)$/);
    const t = m && window.STUDY[m[1]] ? m[1] : null;
    document.body.classList.toggle("studying", Boolean(t));
    $("study").hidden = !t;
    if (t) { renderStudy(t); scrollTo({ top: 0 }); document.title = `${TAG_NAME[t]} · Study · Akhbaar`; }
    else document.title = "Akhbaar — Pakistan and world news, one page";
  }
  addEventListener("hashchange", route);

  // ---- quick-read panel -------------------------------------------------------
  let lastFocus = null;
  const row = (k, v) => (v ? `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>` : "");
  function readerBody(s) {
    const o = src(s);
    if (!s.type) { // main news
      const rel = related.get(s.id) || [];
      return `${media(s)}<div class="r-in">${meta(s)}
        <p class="r-cat">${esc(o.region || s.region)}${s.category && s.category !== (o.region || s.region) ? " · " + esc(s.category) : ""}</p>
        <h2 id="rTitle">${esc(s.title)}</h2>
        <p class="r-sum">${s.summary ? esc(s.summary) : `${esc(o.name)} didn't include a summary for this story.`}</p>
        <div class="r-actions"><a class="r-go" href="${esc(s.link)}" target="_blank" rel="noopener">Read full story on ${esc(o.name)} ↗</a><button class="r-copy" data-link="${esc(s.link)}">Copy link</button></div>
        ${rel.length ? `<h3 class="r-h">Also covered by</h3><ul class="r-rel">${rel.map((r) => `<li><button data-open="${esc(r.id)}"><span class="src"><i class="dot" style="background:${esc(src(r).color)}"></i>${esc(src(r).name)}</span><span class="t">${esc(r.title)}</span><span class="a">${ago(r.publishedAt)}</span></button></li>`).join("")}</ul>` : ""}
        <p class="r-note">${s.via === "fallback" ? "Headline found through Google News. " : ""}Summary from ${esc(o.name)}'s feed. The full article and all rights belong to ${esc(o.name)}.</p></div>`;
    }
    // cyber items
    const tags = tagLinks(s);
    let details = "", go = "", note = "";
    if (s.type === "news") { go = `Read full story on ${o.name}`; note = `Summary from ${o.name}'s feed. The full article belongs to ${o.name}.`; }
    if (s.type === "advisory") { details = row("Advisory", `No ${s.extra.number} · ${s.extra.year}`) + row("Published", day(s.publishedAt)); go = "Open the advisory (PDF)"; note = "Official advisory from PKCERT, Pakistan's National CERT."; }
    if (s.type === "ransom") { details = row("Group", s.extra.group) + row("Sector", s.extra.sector) + row("Country", s.extra.country) + row("Listed", day(s.publishedAt)); go = `About the ${s.extra.group} group`; note = "Source: Ransomware.live. This is what the attackers posted on their leak site; it may not be confirmed, and Akhbaar doesn't show victims' names."; }
    if (s.type === "kev") { details = row("CVE", s.extra.cve) + row("Vendor", s.extra.vendor) + row("Product", s.extra.product) + row("Added to KEV", day(s.publishedAt)) + row("Used in ransomware", s.extra.ransomware ? "Yes, known" : "Not known") + row("What to do", s.extra.action); go = "View this CVE on NVD"; note = "From CISA's Known Exploited Vulnerabilities catalog: bugs confirmed to be used in real attacks."; }
    return `${s.image ? media(s) : `<div class="r-band lbl-${s.type}"></div>`}<div class="r-in">
      <div class="top">${label(s)}${meta(s)}</div>
      <h2 id="rTitle">${esc(s.title)}</h2>
      ${s.summary ? `<p class="r-sum">${esc(s.summary)}</p>` : ""}
      ${details ? `<dl class="r-facts">${details}</dl>` : ""}
      ${tags ? `<h3 class="r-h sm">Learn about it</h3>${tags}` : ""}
      <div class="r-actions"><a class="r-go" href="${esc(s.link)}" target="_blank" rel="noopener">${esc(go)} ↗</a><button class="r-copy" data-link="${esc(s.link)}">Copy link</button></div>
      <p class="r-note">${esc(note)}</p></div>`;
  }
  const openReader = (s) => s && openPanel(readerBody(s));
  // Opens the panel with any HTML (news stories here, Community posts in community.js)
  function openPanel(html) {
    $("rBody").innerHTML = html;
    if (!$("reader").hidden) { $("reader").scrollTop = 0; $("rClose").focus(); return; }
    lastFocus = document.activeElement;
    $("reader").hidden = $("scrim").hidden = false;
    document.body.classList.add("reading");
    requestAnimationFrame(() => $("reader").classList.add("open"));
    $("reader").scrollTop = 0;
    $("rClose").focus();
  }
  function closePanel() {
    if ($("reader").hidden) return;
    $("reader").classList.remove("open");
    document.body.classList.remove("reading");
    $("scrim").hidden = true;
    setTimeout(() => { $("reader").hidden = true; }, 250);
    lastFocus?.focus?.();
  }
  $("rClose").onclick = closePanel;
  $("scrim").onclick = closePanel;
  $("reader").addEventListener("click", async (e) => {
    if (e.target.closest("[data-study]")) return closePanel(); // tag link: go to its Study page
    const c = e.target.closest(".r-copy");
    if (c) {
      try { await navigator.clipboard.writeText(c.dataset.link); c.textContent = "Copied ✓"; }
      catch { c.textContent = "Couldn't copy"; }
      setTimeout(() => (c.textContent = "Copy link"), 1800);
    }
  });

  // ---- talking to the server ----
  async function loadSources() {
    srcList = await (await fetch("/api/sources")).json();
    SRC = Object.fromEntries(srcList.map((o) => [o.id, o]));
  }
  function setStories(data) {
    all = data.items;
    buildRelated();
    lastSeen = data.lastRefresh;
    indexAll();
  }
  const indexAll = () => { byId = new Map([...all, ...cyAll].map((s) => [s.id, s])); };

  // If the server refreshed while the reader is scrolled into the news, show a
  // "new stories" button instead of moving the page under them.
  async function poll(force = false) {
    try {
      const [data, cy] = await Promise.all([fetch("/api/news").then((r) => r.json()), fetch("/api/cyber").then((r) => r.json())]);
      await loadSources();
      cyAll = cy.items; rlConfigured = cy.ransomwareConfigured;
      nextRefresh = data.nextRefresh && new Date(data.nextRefresh);
      const reading = window.scrollY > $("news").offsetTop - 200 || !$("reader").hidden;
      if (force || !all.length || !reading) { setStories(data); pending = null; $("newbar").hidden = true; }
      else if (data.lastRefresh !== lastSeen) { pending = data; $("newbar").hidden = tab === "Cyber" || tab === "Community"; }
      indexAll();
      $("footUpd").textContent = data.lastRefresh ? `Last fetched ${hhmm(data.lastRefresh)} · refreshed every 25 minutes` : "Fetching feeds…";
      render();
      if (!$("study").hidden) route(); // refresh the Study page's latest stories
      if (!data.lastRefresh) setTimeout(poll, 4000); // server is still doing its first fetch
    } catch {
      $("badge").textContent = "Offline · retrying";
    }
  }

  // ---- search: hero form and CTA form share one query ----
  function search(value) {
    q = value.trim();
    $("heroQ").value = $("ctaQ").value = q;
    render();
    $("news").scrollIntoView({ behavior: "smooth" });
  }
  $("heroForm").onsubmit = (e) => { e.preventDefault(); search($("heroQ").value); };
  $("ctaForm").onsubmit = (e) => { e.preventDefault(); search($("ctaQ").value); };
  $("qChip").onclick = () => { q = ""; $("heroQ").value = $("ctaQ").value = ""; render(); };

  // ---- clicks: tabs, source chips, cyber toggles, story cards ----
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-study]")) return;            // tag/learn link: let the #study-… link work
    const t = e.target.closest("[data-t]");
    if (t) { tab = t.dataset.t; render(); return; }          // nav links also change the hash to #news
    const c = e.target.closest("[data-s]");
    if (c) { const id = c.dataset.s; off.has(id) ? off.delete(id) : off.add(id); render(); return; }
    const r = e.target.closest("[data-cr]");
    if (r) { cyRegion = r.dataset.cr; render(); return; }
    const g = e.target.closest("[data-ct]");
    if (g) { cyTag = g.dataset.ct; render(); return; }
    const o = e.target.closest("[data-open]");
    if (o) return openReader(byId.get(o.dataset.open));
    const card = e.target.closest(".card[data-id]");
    if (card) openReader(byId.get(card.dataset.id));
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") return closePanel();
    const card = e.target.closest?.(".card[data-id]");
    if (card && (e.key === "Enter" || e.key === " ") && !e.target.closest("[data-study]")) { e.preventDefault(); openReader(byId.get(card.dataset.id)); }
  });
  $("newbar").onclick = () => { setStories(pending); pending = null; $("newbar").hidden = true; render(); $("news").scrollIntoView({ behavior: "smooth" }); };
  $("checkNow").onclick = async () => { const b = $("checkNow"); b.disabled = true; b.classList.add("busy"); await poll(true); b.disabled = false; b.classList.remove("busy"); };

  // broken thumbnail -> coloured placeholder (error events don't bubble, so listen in capture phase)
  document.addEventListener("error", (e) => {
    const img = e.target;
    if (img.tagName !== "IMG" || !img.dataset.c) return;
    const ph = document.createElement("div");
    ph.className = "ph";
    ph.style.setProperty("--c", img.dataset.c);
    ph.textContent = img.dataset.n;
    img.replaceWith(ph);
  }, true);

  // ---- mobile menu ----
  const menu = $("menu"), menuBtn = $("menuBtn");
  const setMenu = (open) => { menu.hidden = !open; menuBtn.setAttribute("aria-expanded", open); };
  menuBtn.onclick = () => setMenu(menu.hidden);
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
  addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });
  addEventListener("resize", () => { if (innerWidth > 980) setMenu(false); });

  // ---- countdown ring to the server's next refresh ----
  setInterval(() => {
    if (!nextRefresh) return;
    const left = Math.max(0, Math.round((nextRefresh - Date.now()) / 1000));
    $("cd").textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
    $("arc").setAttribute("stroke-dashoffset", (94.2 * (1 - left / CYCLE_S)).toFixed(1));
    if (left === 0 && !waiting) { waiting = true; setTimeout(() => { waiting = false; poll(); }, 20000); }
  }, 1000);

  // helpers shared with community.js (loaded after this file)
  window.AK = { esc, ago, openPanel, closePanel };

  route();
  poll(true);
  setInterval(poll, POLL_MS);
}
