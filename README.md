# Akhbaar — Pakistan and world news, plus a Cyber desk and Community posts

A news aggregator. The server reads RSS feeds on a schedule, cleans them up, and serves them to one page. Every story credits and links to the outlet that published it.

The **Community** tab lets readers sign up and publish their own posts. Accounts and posts are stored in MongoDB. Anyone can read posts; only logged-in users can write, and only the author can edit or delete a post.

## Run it

You need Node.js 18 or newer (`node -v`).

The project has two folders: `backend/` (the Node.js server) and `frontend/` (the web page: HTML, CSS, JavaScript). The server also sends the frontend files to the browser, so there is only one command to run, inside `backend/`:

```bash
cd backend
npm install
npm start
```

Open http://localhost:3000. The first fetch takes a few seconds.

### Community tab: MongoDB

The news works without a database. The Community tab needs MongoDB:

1. Install **MongoDB Community Server** (on Windows, keep "Install MongoDB as a Service" ticked so it runs in the background). MongoDB Compass is only the viewer.
2. Check it's running: open Compass and connect to `mongodb://localhost:27017`.
3. In `backend/`, copy `.env.example` to `.env` and set `JWT_SECRET=` to any long random text.
4. In `backend/`, run `npm install` (once), then `npm start`. The terminal should say `[db] connected to MongoDB`.

Akhbaar creates its own database called `akhbaar`, with two collections: `users` and `posts`. You can watch them fill up in Compass.

To use MongoDB Atlas (free cloud database) instead, put its connection string in `backend/.env` as `MONGO_URI=...`.

Never commit `backend/.env` to GitHub: it holds `JWT_SECRET`. (`.gitignore` already keeps it out.)

## Files

| File | Job |
|---|---|
| `backend/server.js` | Starts the app: serves `frontend/`, connects the news and Community routes, connects to MongoDB, starts the feed refresh |
| `backend/loadEnv.js` | Loads the settings in `.env` without an extra package |
| `backend/database.js` | Connects to MongoDB (`MONGO_URI`, default `mongodb://127.0.0.1:27017/akhbaar`) |
| `backend/errors.js` | `httpError`, database-offline check, and the error handler that turns every error into `{ error }` JSON |
| `backend/news/sources.js` | Every source: outlet name, colour, region (Pakistan/World), section (news/cyber), URL |
| `backend/news/readFeed.js` | Reads any RSS feed: retries, fallback URL, images, summaries, article-page meta tags |
| `backend/news/readCyberFeed.js` | Reads a cyber RSS feed with `readFeed.js`, removes adverts, adds threat tags |
| `backend/news/cleanText.js` | Turns the HTML in feed descriptions into a clean two-sentence summary |
| `backend/news/tagStory.js` | Keyword rules that tag cyber items: Ransomware, Phishing, Data breach, Vulnerability, Malware, Scam/Fraud |
| `backend/news/newsStore.js` | Keeps stories in memory and refreshes every feed every 25 minutes |
| `backend/news/newsRoutes.js` | `/api/news`, `/api/cyber`, `/api/sources`, `/api/health` |
| `backend/news/imageProxy.js` | `/img`: serves story pictures through the server, with a small cache |
| `backend/community/UserModel.js` | User schema: name, email (unique), password hash |
| `backend/community/PostModel.js` | Post schema: title, text, image link, source link, author (links to a User), editedAt |
| `backend/community/loginMiddleware.js` | Login tokens (JWT in an httpOnly cookie) and the `requireLogin` check |
| `backend/community/authRoutes.js` | Sign up, log in, log out, "who am I"; bcrypt hashing, rate limit on login |
| `backend/community/postRoutes.js` | Posts CRUD; input checks; only the author can edit or delete |
| `frontend/index.html` | Page structure |
| `frontend/style.css` | Design system, layout for phones, Cyber and Study styles |
| `frontend/js/main.js` | Starts the page: tabs, search, clicks, phone menu, countdown, asks for news every 2 minutes |
| `frontend/js/helpers.js` | Small shared tools: safe text for HTML, "5 min ago" times |
| `frontend/js/api.js` | Every request to the server in one place |
| `frontend/js/state.js` | What the page knows and what the reader chose (tab, search, filters) |
| `frontend/js/cards.js` | Pieces every story card is built from: picture, outlet line, summary |
| `frontend/js/news.js` | News tabs: source chips, bento grid, more-stories list |
| `frontend/js/cyber.js` | Cyber section: Pakistan/World switch, threat tags, cyber cards, Learn tiles |
| `frontend/js/study.js` | The six Study pages: their text, where to report in Pakistan, and drawing a page from its address |
| `frontend/js/reader.js` | The quick-read panel |
| `frontend/js/community.js` | Community tab: login/sign-up forms, post list, new/edit post form, delete |

## API

- `GET /api/news?region=Pakistan|World|Tech&source=dawn,bbc&q=word`: main news, newest first. Pakistan/World filter by the **outlet's** country.
- `GET /api/cyber?region=Pakistan|World&tag=phishing`: cyber stories, each with its threat tags
- `GET /api/sources`: every source with its status (Live, Failed, via fallback)
- `GET /api/health`: uptime and counts, for uptime monitors
- `POST /api/auth/signup` `{ name, email, password }`, `POST /api/auth/login` `{ email, password }`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/posts` (public), `GET /api/posts/mine` (login), `GET /api/posts/:id` (public), `POST /api/posts` (login), `PUT /api/posts/:id` and `DELETE /api/posts/:id` (login, author only)
- Errors always come back as `{ "error": "message" }` with a status code: 400 bad input, 401 not logged in, 403 not your post, 404 not found, 409 email taken, 429 too many tries, 503 database offline
- `GET /img?u=<image url>`: serves a thumbnail through the server; only accepts image URLs that came from the feeds (no SSRF)

## Sources

**News.** Pakistan: Dawn, ProPakistani, Express Tribune. World: BBC News, Al Jazeera. If aljazeera.com can't be reached (it's blocked on some networks), Al Jazeera headlines come through Google News instead, without photos or summaries.

**Cyber, Pakistan:** TechJuice cybersecurity feed, ProPakistani cyber-crime and cybersecurity feeds.

**Cyber, World:** BleepingComputer (security stories only, sponsored posts removed), The Hacker News (webinar promos removed).

All sources, news and cyber, are RSS feeds read by the same code (`backend/news/readFeed.js`).

## Study pages

`#study-ransomware`, `#study-phishing`, `#study-data-breach`, `#study-vulnerability`, `#study-malware`, `#study-scam`. Each has: what it is, how it works, warning signs, how to protect yourself, where to report in Pakistan, and the latest Pakistan and World items with that tag. Tapping a tag on any cyber card opens its page.
