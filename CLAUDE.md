# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Writing style

Use British English spelling in all content, copy, and comments (e.g. "colour" not "color", "organise" not "organize").

## What this is

A static marketing/community website for Fletcher Moss Social Tennis Club, deployed on Vercel. There is no build step, no bundler, and no frontend framework — each page is a single self-contained HTML file with inline `<style>` and `<script>` blocks. Data persistence is handled by Vercel serverless functions in `api/` that read/write JSON files directly in this GitHub repo via the GitHub Contents API (the JSON files act as the "database").

## Page naming

`singles-league.html` is the **FMST Singles League**. Its data still lives in `boxleague.json` / `api/boxleague.js` under the old name. `box-league.html` is only a redirect for old links; keep it.

`signup.html` is the session sign-up page. It does **not** use the GitHub-as-a-database pattern the other pages use. See "Session sign-up" below before changing it.

## Data flow

Each data-backed page follows the same pattern: `<script>` in the HTML calls `fetch('/api/<name>')` on load to GET the current JSON, renders it, and POSTs updates back through the same endpoint. There is no database — `api/*.js` functions read and write the corresponding root-level JSON file (`noticeboard.json`, `boxleague.json`, `pairings.json`, `bookings.json`) in this repo using the GitHub Contents API, so every save creates a commit to this repo. All four go through `api/_lib/repo-json.js`, which retries when two saves collide on the same file version; don't hand-roll GitHub fetches in a handler.

Each `api/*.js` handler requires `GIT_TOKEN` as a Vercel environment variable (a GitHub token with contents write access to this repo), and every admin action also needs the Upstash Redis variables for the password throttle — there is no local `.env` file, so these functions only work when deployed on Vercel, not run locally as plain Node.

Write operations (POST) are gated by a shared admin password checked server-side inside each handler; GET requests are unauthenticated and public. `boxleague.js` additionally accepts an unauthenticated `submit_score` request type for players to record match results without the admin password.

On the page side, every admin sign-in goes through `admin-unlock.js` at the repo root, loaded with `<script src="/admin-unlock.js"></script>` before each page's own script. It is the one deliberate exception to "each page is self-contained": it owns the sign-in box, keeps the password in `sessionStorage` (one sign-in per tab, shared across pages), and `FMSTAdmin.post()` adds the password to admin requests and signs out on a rejection. Don't add a password field, a `prompt()` or a direct `sessionStorage` read to a page; use `FMSTAdmin.signIn()` / `FMSTAdmin.post()`. Its default check is `api/admin.js`, which only verifies the password.

Every admin password check must go through `checkAdminPassword()` in `api/_lib/admin-auth.js`. It limits wrong guesses per connection through Redis, shared across all endpoints; a plain `password !== ADMIN_PASSWORD` anywhere reopens the brute-force hole on that endpoint.

The admin password comes from the `ADMIN_PASSWORD` environment variable, not a literal in the source. It used to be hardcoded, and because this repo is public it was readable by anyone; that value is burned and must never be reused. Each handler returns a 500 if the variable is missing rather than falling through to an unauthenticated write.

**Important operational caveat:** the live noticeboard, league and pairings backends each commit to `main` whenever someone uses the site, so `origin/main` frequently moves under you. Always `git pull --rebase origin main` before pushing (a plain push will often be rejected as non-fast-forward). These auto-commits only touch the JSON data files, so they rebase cleanly against code/markup changes.

### Court booking (`api/booking.js`, `bookings.json`)

The singles court booking lives on `singles-league.html`. Courts 1 to 4 can be booked for the hour after each session (Monday and Thursday 8 to 9 PM, Saturday 1 to 2 PM) by name only. Once booked, a slot is locked unless the admin clears it. There is no scheduled job for the weekly reset: the file stores a `weekKey` (the Sunday that starts the week, in Europe/London), and any read or write that finds a stale week starts from an empty grid.

### League scoring (domain logic in `api/boxleague.js`)

`recalculateBox()` is the single source of truth for standings, re-run server-side after every change. Matches store `winner` and an optional `noShow` (there is no game-score field — scores were removed). Players self-report results including walkovers; only roster edits and match deletion require the admin password. Leagues hold any number of players (blank admin rows are dropped).

## Session sign-up (`signup.html`, `api/signup.js`)

**This is the one feature that does not store its live state in the repo, and the exception is deliberate.** Sign-up opens at a set time the night before and everyone taps at once. The GitHub Contents API accepts one PUT per file version, so thirty simultaneous writers means one winner and twenty-nine conflicts, then twenty-eight, and so on: roughly 450 write attempts to seat thirty people, plus GitHub's secondary rate limits and a Vercel redeploy per commit. Do not "simplify" this back onto a JSON file in the repo.

- **Live state: Upstash Redis**, via the Vercel marketplace integration. `api/_lib/redis.js` is a thin REST client and reads `KV_REST_API_URL` / `KV_REST_API_TOKEN` (or the `UPSTASH_REDIS_REST_*` spelling).
- **History: the repo.** `api/_lib/archive.js` writes the finished list to `signups/<date>.json` once, when the session is reset. One commit per session, not one per tap.

The queue is a single Redis list and **its order is the queue**: with the default capacity (`DEFAULT_CAPACITY` in `api/_lib/signup-core.js`), positions 1-16 are main players (4 courts of 4), 17-18 are subs, 19-28 are the waiting list. The organiser can change the capacity for a session (the `capacity` action), and it is stored with that session. Removing anyone shifts everyone below up one, which is exactly the club's promotion rule (next in line becomes a sub, sub 1 becomes main 16) with no separate promotion code.

`STORE_SCRIPT` in `api/_lib/signup-store.js` is Lua and runs inside Redis. Joining checks the token, checks capacity, and resolves a display-name clash in **one atomic step**. Splitting any of that into separate commands reintroduces the race.

Names are published as first name plus an initial ("John Smith" becomes "John S."). A clash becomes "John S.2". This is not cosmetic: the pairings tool matches players by name string, so two identical names would be renamed and swapped as one person.

Cancel tokens are never returned by the API. They are the only thing stopping a stranger cancelling someone else's place, and the endpoint is public. The caller sends its own token and gets a `mine` flag back.

The server decides whether sign-up is open, by comparing its own clock to `opensAt`. Never gate the button on the browser clock.

**The pairings board follows the sign-up.** When someone leaves or is removed, `api/signup.js` calls `autoSyncPairings()` in `api/_lib/pairings-sync.js`, which applies the sign-up's promotion rule to `pairings.json`: the first sub takes the leaver's exact places, the new sub takes that sub's. It only acts on a board stamped with the same sign-up session (`signupSession`), only before the session starts (`sessionStartsAt()`), and only when every place can be handed over; otherwise the organiser sees a prompt on the board. It is guarded and time-limited so it can never fail or hold up a cancellation. The organiser's "Update from sign-up" button uses the same `planSignupSync()` through `api/pairings.js`, so the two cannot disagree.

A board that follows the sign-up stores `signupNames`, pairs of sign-up name and name on the board, kept up by the server on every save (`signupPairs()`). Only a paired player can count as a dropout. Don't go back to "on the board but not on the sign-up": that is also true of a guest typed in by hand and of anyone renamed on the board, and both used to lose their games to a sub. A board with no `signupNames` still falls back to matching by name.

Every save from `pairings.html` sends the whole board, so it also sends `base`, the `updated` stamp of the board it loaded. `api/pairings.js` answers 409 if the stored board has moved on, and the page reloads. Generating from the list and resetting are deliberate replacements and send no `base`.

## Editing data-backed pages

When changing the shape of data used by a page (e.g. adding a field to a box-league player), update three places together: the inline `<script>` in the HTML page, the corresponding `api/*.js` handler's read/write logic, and — if you want existing data to reflect it immediately rather than waiting for the next save — the root JSON file itself.

## Design system

The `design-system/` directory is the **Fletcher Moss Design System**, a self-contained brand kit and reference export. It is a *reference*, **not** wired into the live site: the production pages do not `<link>` its `styles.css` or import its `.jsx` components, and there is no build step that consumes them. Apply the system by hand-translating its tokens and rules into each page's inline `<style>`. Treat the `.jsx`/`ui_kits` files as design specimens, not shippable code.

Token source of truth is `design-system/tokens/*.css` (also flattened in `design-system/_ds_manifest.json`).

Key principles of the "premium refresh" when restyling (full rationale in [design-system/readme.md](design-system/readme.md)):

- **No emoji.** The original pages used emoji as ad-hoc icons/section markers (📋🎾✅❌ etc.); the refresh removes them. Use plain type or hand-inlined Lucide-style SVG line icons (the production pages inline the SVG paths directly rather than loading the Lucide runtime). Don't reintroduce emoji into markup or alert copy.
- **Tonal gradients, not hard edges.** Full-bleed section bands transition within one hue family (`--gradient-*` tokens); the page background ramps pale-green to paper to white down the scroll.
- **Shadow-only cards** (no coloured accent borders), soft warm two-layer shadows (`--shadow-*`), 12–18px radii; pills reserved for status chips and the circular logo.
- The club **badge** (`fletcher-moss-logo.png`) is the one mark that stays photographic — never redraw or iconify it.

All four production pages (`index.html`, `singles-league.html`, `pairings.html`, `signup.html`) use the system, with the tokens copied into each page's inline `:root`. Keep them in sync when a shared token or the header/footer changes.

**Shared header and menu:** the four pages carry the same header markup, styles and script, so a change to one goes into all four. Wide screens get a row of tabs (`.nav-links` holding `.nav-rail` groups, with the current page or section highlighted). Narrower screens get the cream Sign-up button (`.top-cta`) and the menu button, whose panel (`.mobile-nav`) carries every link. The switch-over widths were measured so the full club name and every tab fit: 1760px on the homepage, 1360px on the other pages. On the homepage, in-page section links go through `jumpToSection()` so the section heading lands just below the sticky bar instead of hidden under it.

**Copy style:** plain and human. No em dashes as parenthetical breaks (write two sentences instead); write time ranges as "6:00 to 8:00 PM". Reuse the club's existing phrasing rather than inventing marketing lines.

**Homepage feature bands:** full-bleed photographic `.feature-band` sections punctuate the content (kicker + serif headline over a scrimmed photo). Full-bleed is done inside the single `.page-wrap` container with `width:100vw; margin-left:calc(50% - 50vw)` (`body` has `overflow-x:hidden`). Keep band backgrounds static — do **not** use scroll parallax on them (an earlier parallax attempt caused a white-bar bug). Only four real club photos exist, so imagery is scarce; reuse thoughtfully.

**Homepage top bar:** it shrinks once you scroll past the hero, and it is `position: sticky`, so it sits in the page flow. Any shrink that moves the content below makes the browser shift the scroll to keep the reader's place, which can carry the scroll back over the threshold and loop: the bar flickers between big and small. This has happened twice. The fix is that `.top-bar.compact` carries a bottom margin of `--bar-shrink` (measured by `measureTopBar()`), so the content never moves. Don't remove that margin, and if you change anything that affects the bar's height, check that stopping a scroll just past the hero on a laptop switches the bar exactly once. Tuning the 140/90px thresholds alone does not fix it.

## Tests, no build/lint tooling

`node --test tests/*.test.mjs` runs the API regression tests with no install. They run the real handlers against an in-memory GitHub Contents API and Redis, so no secrets or network are needed. The sign-up tests in `tests/high-priority.test.mjs` skip unless `FMST_REDIS_SERVER` points at a `redis-server` binary:

```
FMST_REDIS_SERVER=$(which redis-server) node --test tests/*.test.mjs
node --test tests/pairings-change.test.mjs                     # one file
node --test --test-name-pattern="booked twice" tests/*.test.mjs  # one test by name
```

Two browser harnesses cover the client side. Serve the repo root (below), then open `/test-signup.html`, which imports `api/_lib/signup-core.js` directly and prints a pass/fail table, or `/tests/browser-high-priority.html`, which loads `signup.html` against mocked API responses.

Verify page changes by running a static file server from the repo root and checking behaviour in a browser:

```
python3 -m http.server 8000
```

Note that `api/*.js` functions do **not** run under a plain static server — they need `GIT_TOKEN` and only work deployed on Vercel. To exercise data-backed pages locally, mock `fetch('/api/...')` in the browser console against the root JSON file. Vercel deploys `api/*.js` automatically as serverless functions on push; there's no separate deploy command.

## What is not deployed

`.vercelignore` keeps `tests/`, `test-signup.html`, `PM-REPORTS/` and `design-system/` in git but off the live site. Add any new internal-only file there too, because this repo is public and anything deployed is reachable on the club's domain.

## SEO/sitemap

`sitemap.xml` lists the public pages. When adding a new page, add it here too. `google705e088e9a41894e.html` is a Google Search Console site-verification file — leave it as-is, it is not a real page.

## Skills

Project-specific Claude Code skills live under `.claude/skills/<name>/SKILL.md` and are indexed in [SKILLS.md](SKILLS.md). Check there before creating a new skill, and add a row when adding one.

`/pm` writes to `PM-REPORTS/`, where `BACKLOG.md` is the standing list of known issues and the dated sweep files are history. [NEXT-STEPS.md](NEXT-STEPS.md) records the agreed growth plan (analytics first, then a first-session and FAQ page).

`fletcher-moss-design` generates on-brand interfaces and prototypes from the design system. The loadable skill is [.claude/skills/fletcher-moss-design/SKILL.md](.claude/skills/fletcher-moss-design/SKILL.md), which points at the brand kit in `design-system/`. The original export also ships a `design-system/SKILL.md`, but Claude Code only scans `.claude/skills/`, so that copy never loads. Leave it as part of the untouched export and keep the `.claude/skills/` copy as the live one.
