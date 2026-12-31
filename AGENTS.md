# AGENTS.md

Instructions for AI coding agents working in this repository. Read this before making changes.

## Project overview

The PROBNAYA marketing site. A static, multi-page website — plain HTML/CSS/JS, no framework and no build step. Each page is a real `.html` file with its own `<head>`; there is no client-side router and no templating engine. Shared code lives in `css/style.css` (design tokens as CSS custom properties) and `js/` (canvas engine, theme, navigation and reading-plane behavior).

Keep it this way. Do not introduce a frontend framework, bundler, or package manager unless the task explicitly calls for it — dependency-light and readable-by-inspection is a deliberate constraint, not an oversight.

## Running locally

No install step. Serve the directory with any static file server, e.g.:

```
python3 -m http.server 4173
```

`.claude/launch.json` already defines this for the Claude Code browser preview. Open `index.html` (or any other page) directly — nothing needs a build.

## Code style

For Open Graph and Twitter/X images, read `docs/social-image-identity.md` and
inspect its reference assets before designing. Social previews must inherit
PROBNAYA's existing Archivo / Geist Mono typography and graphic identity, even
when a project's own page uses different fonts. Preserve approved project
concepts and palettes within that relationship; do not invent a separate OG
identity from the project page alone.

- HTML: one file per page, chrome (header/mobile-header/index/footer) duplicated across pages rather than templated. This is intentional — no build step to inject partials, and duplication here is cheap to read and cheap to grep.
- CSS: all shared styling lives in `css/style.css`. Design tokens (`--ink`, `--paper`, `--blue`, `--mid`, `--faint`, `--border`, etc.) are CSS custom properties on `:root` — use them, don't hardcode hex values in new rules. Use the existing responsive breakpoints and selector scopes. Shared light and dark tokens live in `css/style.css`; `js/theme.js` runs before stylesheets and applies the saved or system preference. Preserve physical object artwork and print colors. Article-specific styles and canvas rendering must respond to the theme where applicable.
- JS: no transpilation, no modules/bundling — plain `<script>` tags, loaded in dependency order (`apparatus.js` before page-specific inline scripts). Keep functions small and avoid adding a state-management or templating library for what a few `document.querySelector` calls already do.

## The apparatus (`js/apparatus.js`)

The canvas figures on every page are live simulations, not decorative animations — this distinction matters and should survive future edits:

- Every plate advances by measured delta-time (`dt`, `norm = dt * 60`), never by a fixed per-frame constant. A per-frame constant makes the drawing run faster on a 120/144Hz display than a 60Hz one — this has been a real, repeated bug in this file. When adding a new plate or changing an existing one, scale continuous motion by `norm` and pace any *periodic* effect (a fade every N frames, a sample every N ticks) with a fractional accumulator (`acc += norm; while (acc >= N) { acc -= N; ... }`), not `frame % N` or `Math.round`.
- Preserve the original cadence and alpha/speed constants when refactoring — the feel is meant to be restrained and mechanical (a plotter, not a screensaver). If a change makes a figure look smoother or more "animated," that's a regression, not an improvement.
- There is one shared `requestAnimationFrame` loop with a watchdog (`js/apparatus.js`, `ensureLoop`) — don't start a second `rAF` loop per plate.

## The mail handlers (`api/intake.js`, `api/observations.js`)

Vercel serverless functions, separate from the static site. `package.json` exists for them and for the Observations publishing scripts (`npm run observation:*`, which use Node's standard library only); `nodemailer` is the only dependency, and nothing in the site pages uses it.

Mail delivery uses Google Workspace SMTP with credentials supplied by the environment (`SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`). Never hardcode or commit credentials. The sender address must remain the authenticated account or a verified alias on it. Both handlers send only to `mail@probnaya.work`, never to the person who submitted, and log codes only, never submitted content or addresses.

`api/observations.js` receives Observations. It stores nothing: the mailbox message is the editorial queue. Publication is a deliberate terminal step: `npm run observation:new`, `:validate`, `:preview`, `:publish` (`scripts/observations/`, documented in `docs/observations-publishing.md`). Each published Observation is a committed record in `observations/<number>/` at the archival address `/observations/<number>` (three digits, never reused, recorded in `observations/ledger.json`; the number is an address only and must never be shown in the interface), and the build writes its sheet page, two GENERATED regions of `observations.html`, and one of `sitemap.xml`. The approved visual source for Observations is fixed in `docs/observations-publishing.md` §0 (the first-pass design file, approved despite "superseded" in its name); never switch to another design file on your own. Git stores published public material only (drafts, raw submissions, and editorial notes stay outside it; see `docs/observations-publishing.md` §9), and the section has one shared social image (§10), never one per publication. Never edit generated output by hand, never commit `observations/_drafts/`, and keep the publishing commands free of git, network, and deployment side effects. The endpoint's limits keep every request under the Vercel Function body limit (4.5 MB), and `js/observation-attachment.js` prepares oversized images in the browser to match. `js/observations-field.js` draws the field above the sequence. `api/views.js` and `js/observation-views.js` keep the public reading count of each Observation, one browser once a day, in the owner-approved separate audience database (`AUDIENCE_DATABASE_URL`); the request carries the archival number only, and nothing identifies a reader (`docs/observations-publishing.md` §11). `api/engagement.js` records anonymous article milestones in that same hourly aggregate table. The legacy Blob store remains a fallback when the new database is not configured. See `docs/audience-analytics.md` for the December 25 decision and known historical gap. Never add further storage, a database, or automatic mail to senders without an explicit decision. Working procedure, limits, the pending mail-credential change, and the publication and media-sanitisation checklist are in `docs/observations.md`. The repository is public: never commit unpublished material or sender addresses. Whether a published Observation belongs, privately, to someone's PROBNAYA account lives only in the Access database, keyed by the archival number alone (`docs/observation-ownership.md`); never let that state, an address, or its lookup reach the record, the build, or the public site.

## Navigation: the index

The header lists no sections. It carries the brand, ENTER, one index control and SUBMIT A PROBLEM; the phone header carries the brand, ENTER and the same control. The control states where the visitor is (`.pos`, full in the desktop header and short in the phone header; none on the home page) and opens `<nav class="site-index">`.

The Index has three groups under THE LABORATORY'S OWN WORK: Instruments (0x2F, 057), Human (Chinotto, HEARD, FIELDWORK), and Objects (MPA–01, Frame 37, EX–, Probniki). Group headings are labels, with direct destinations beneath them. The homepage, laboratory landing page and Investigations pages link to the Investigations register before About the laboratory. ARRIVES FROM OUTSIDE contains Observations and Submit a problem. The current group carries `aria-current="true"`; the current destination carries `aria-current="page"`. Investigation sheets mark the Investigations route `"page"`. An Observation sheet marks its parent route `"true"`. Current states and hover use thin underlines, not filled rows.

`js/site.js` opens and closes the Index, keeps keyboard navigation within the visible header and panel, and makes the covered main/footer inert. Escape restores focus to the trigger. There is no bottom bar. The footer names `mail@probnaya.work`. `test/navigation.test.js` holds every page to the shared structure; `test/index-behavior.test.js` covers the interaction. A new page copies the chrome of an existing one and sets its position and current group. Observation sheets take their chrome from `observations.html` at build time.

The homepage introduces the laboratory. Published investigations live at `/investigations`; keep unpublished material outside the public repository. The register has topic and format filters, including Psychology and Reflective essays. The homepage reading plane shows the five latest published entries in register order. Update the cards, dates, links, initial title and count when the register changes. Preserve native swipe, keyboard navigation, pause and reduced-motion behavior, the edge-to-edge mobile track and the opening screen apparatus.

## Objects (`objects/`)

`/objects` lists objects the laboratory proposes and issues; `/objects/001` is Object 001, EX–. Its behaviour (`objects/001/js/`) and wallpapers (`objects/001/wallpapers/`) are a deploy artifact copied from `probnaya-work/objects` (`ex/`) by `scripts/sync-ex.sh`, like `instrument-mpa/`: never edit them here. Being that repository's code, they are ES modules, loaded by one `<script type="module">` on the surface-owned `objects/001/index.html`. The interest form asks for an email address only, sends the ground and finish chosen on the page with it, posts to `/api/intake` on channel B and is never an order: no payment, no postal address. See `docs/objects-integration.md`.

## Testing / verification

The serverless functions have executable test suites; none of them contacts SMTP, Stripe, or the view store:

```
npm test
```

(`node --test test/intake.test.js test/machine-portrait.test.js test/observations.test.js test/observations-publishing.test.js test/observation-views.test.js test/objects.test.js test/navigation.test.js`.)

To exercise the Observations form locally without sending mail, set `OBSERVATIONS_DEV_OUTBOX=1` for the dev server; the endpoint then prints the message to the terminal. It refuses to do so on Vercel. Likewise `VIEWS_DEV_MEMORY=1` gives the reading count an in-memory store.

Name the file, not the directory. Tests live outside `api/` so Vercel never
turns test harnesses into public Functions.

The pages themselves have no automated tests. Before considering a visual or interaction change done:

1. Serve the site locally and check the page in-browser (both the change and anything it might affect).
2. Check both breakpoints — desktop and the mobile layout below 760px (resize or use device emulation). The two are meant to be structurally different (hero-only mobile index screen, the phone header's shorter position), not just a scaled-down desktop.
3. Check both light and dark appearance, theme persistence, keyboard focus and the browser console for errors. For Investigations, check the reading-plane title/link synchronization, mobile swipe and reduced-motion behavior.

`js/apparatus.js` is pure enough to unit-test headlessly with Node's `vm` module against a mocked canvas/`requestAnimationFrame` — useful for verifying a builder doesn't throw across different simulated frame rates (60Hz, 144Hz, a backgrounded-tab stall) before trusting it in-browser. Write such a harness to a scratch file rather than committing it as project infrastructure unless asked to.

## Commits

Follow `docs/commit-convention.md`. In short: `type(scope): imperative subject`, one logical change per commit, no vague or filler wording, no AI/tool attribution in commit messages or trailers.
