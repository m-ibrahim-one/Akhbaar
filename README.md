# Akhbaar — Pakistan and world news, plus a Cyber desk and Community posts

A news aggregator. The server reads RSS feeds and security data sources on a schedule, cleans them up, and serves them to one page. Every story credits and links to the outlet that published it.

The **Community** tab lets readers sign up and publish their own posts. Accounts and posts are stored in MongoDB. Anyone can read posts; only logged-in users can write, and only the author can edit or delete a post.

## Run it

You need Node.js 18 or newer (`node -v`).

```bash
npm install
npm start
```

Open http://localhost:3000. The first fetch takes a few seconds.

### Community tab: MongoDB

The news works without a database. The Community tab needs MongoDB:

1. Install **MongoDB Community Server** (on Windows, keep "Install MongoDB as a Service" ticked so it runs in the background). MongoDB Compass is only the viewer.
2. Check it's running: open Compass and connect to `mongodb://localhost:27017`.
3. Copy `.env.example` to `.env` and set `JWT_SECRET=` to any long random text.
4. `npm install` (once, for the new packages), then `npm start`. The terminal should say `[db] connected to MongoDB`.

Akhbaar creates its own database called `akhbaar`, with two collections: `users` and `posts`. You can watch them fill up in Compass.

To use MongoDB Atlas (free cloud database) instead, put its connection string in `.env` as `MONGO_URI=...`.

### Optional: ransomware claims

The "Ransomware claim" items come from ransomware.live, whose free API now needs a personal token.

1. Create a free account at https://my.ransomware.live and generate a token.
2. Copy `.env.example` to a new file called `.env` in this folder.
3. Put your token after `RANSOMWARE_LIVE_KEY=` and restart with `npm start`.

Without a token everything else works; the Cyber section just shows a note instead of claims. Never commit `.env` to GitHub.

## Files

| File | Job |
|---|---|
| `server.js` | Schedules refreshes (every 25 min), stores items in memory, serves the API and the image proxy, mounts the Community routes |
| `db.js` | Connects to MongoDB (`MONGO_URI`, default `mongodb://127.0.0.1:27017/akhbaar`) |
| `models/User.js` | User schema: name, email (unique), password hash |
| `models/Post.js` | Post schema: title, text, image link, source link, author (links to a User), editedAt |
| `routes/auth.js` | Sign up, log in, log out, "who am I"; bcrypt hashing, rate limit on login |
| `routes/posts.js` | Posts CRUD; input checks; only the author can edit or delete |
| `middleware/auth.js` | Login tokens (JWT in an httpOnly cookie) and the `requireLogin` check |
| `middleware/errors.js` | `httpError`, database-offline check, and the error handler that turns every error into `{ error }` JSON |
| `sources.js` | Every source: outlet name, colour, region (Pakistan/World), section (news/cyber), URL |
| `feeds.js` | Reads any RSS feed: retries, fallback URL, images, summaries, article-page meta tags |
| `cyber.js` | Cyber collectors: RSS feeds, PKCERT page scraper, ransomware.live API, CISA KEV JSON |
| `tags.js` | Keyword rules that tag cyber items: Ransomware, Phishing, Data breach, Vulnerability, Malware, Scam/Fraud |
| `clean.js` | Turns the HTML in feed descriptions into a clean two-sentence summary |
| `env.js` | Loads `.env` (API keys) without an extra package |
| `public/index.html` | Page structure |
| `public/style.css` | Design system, layout for phones, Cyber and Study styles |
| `public/app.js` | Draws the page: tabs, bento grid, Cyber section, quick-read panel, Study pages, polling |
| `public/study.js` | The text of the six Study pages and where to report in Pakistan |
| `public/community.js` | Community tab: login/sign-up forms, post list, new/edit post form, delete |

## API

- `GET /api/news?region=Pakistan|World|Tech&source=dawn,bbc&q=word`: main news, newest first. Pakistan/World filter by the **outlet's** country.
- `GET /api/cyber?region=Pakistan|World&tag=phishing`: cyber items (`type` = news, advisory, ransom, kev)
- `GET /api/sources`: every source with its status (Live, Failed, Needs key, via fallback)
- `GET /api/health`: uptime and counts, for uptime monitors
- `POST /api/auth/signup` `{ name, email, password }`, `POST /api/auth/login` `{ email, password }`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/posts` (public), `GET /api/posts/mine` (login), `GET /api/posts/:id` (public), `POST /api/posts` (login), `PUT /api/posts/:id` and `DELETE /api/posts/:id` (login, author only)
- Errors always come back as `{ "error": "message" }` with a status code: 400 bad input, 401 not logged in, 403 not your post, 404 not found, 409 email taken, 429 too many tries, 503 database offline
- `GET /img?u=<image url>`: serves a thumbnail through the server; only accepts image URLs that came from the feeds (no SSRF)

## Sources

**News.** Pakistan: Dawn, ProPakistani, Express Tribune. World: BBC News, Al Jazeera. If aljazeera.com can't be reached (it's blocked on some networks), Al Jazeera headlines come through Google News instead, without photos or summaries.

**Cyber, Pakistan:** TechJuice cybersecurity feed, ProPakistani cyber-crime and cybersecurity feeds, PKCERT advisories (scraped from pkcert.gov.pk/advisories, dated from each PDF's Last-Modified header), ransomware.live claims for Pakistan.

**Cyber, World:** BleepingComputer (security stories only, sponsored posts removed), The Hacker News (webinar promos removed), ransomware.live recent claims, CISA Known Exploited Vulnerabilities (newest 12).

Ransomware.live terms we follow: "Source: Ransomware.live" credit with a link wherever claims appear, polling at most hourly, no visitor queries passed through, no raw data republished. Akhbaar shows the group and the victim's sector, never the victim's name.

## Study pages

`#study-ransomware`, `#study-phishing`, `#study-data-breach`, `#study-vulnerability`, `#study-malware`, `#study-scam`. Each has: what it is, how it works, warning signs, how to protect yourself, where to report in Pakistan, and the latest Pakistan and World items with that tag. Tapping a tag on any cyber card opens its page.
