# PROBNAYA

The public website of PROBNAYA, an independent computational laboratory.

The site presents the laboratory, its instruments, and its investigations into
human and machine intelligence. Published work includes engineering studies,
concepts, and reflective essays on psychology and AI. It is a static multi-page website. Live canvas apparatuses render computational
processes through measured, frame-rate-independent simulations.

## Run locally

No installation or build step is required.

```sh
python3 -m http.server 4173
```

Open `http://localhost:4173`.

## Structure

- `index.html` and the other root HTML files define individual pages.
- `css/style.css` contains the shared visual system and responsive layout.
- `js/apparatus.js` runs the canvas simulations.
- `investigations.html` is the published research register with topic and format filters. Each investigation has its own page in `investigations/`.
- `js/reading-plane.js` powers the five latest investigations on the homepage, in register order.
- `js/theme.js` initializes the System, Light and Dark appearance before styles load, and stores explicit preferences locally.
- `js/site.js` contains shared page behavior.
- `api/intake.js` accepts investigation enquiries.
- `api/observations.js` receives Observations and delivers each one to the PROBNAYA mailbox; `js/observation-attachment.js` prepares one attachment in the browser. See `docs/observations.md`. Publishing is a terminal workflow (`npm run observation:new`, `:validate`, `:preview`, `:publish`); see `docs/observations-publishing.md`.
- `api/machine-portrait.js` creates and directly verifies hosted Stripe Checkout Sessions for Machine Portrait issuance.

## Machine Portrait payment configuration

The Machine Portrait apparatus requires four server-side environment variables:

- `STRIPE_SECRET_KEY` — a Stripe secret key; never expose it to browser code.
- `STRIPE_PRICE_ID` — the fixed one-time EUR 5.00 Price used for issuance.
- `STRIPE_LIVEMODE` — `true` for live Stripe resources, `false` for test resources.
- `MPA_PUBLIC_URL` — the absolute `/instrument-mpa/` URL Stripe returns to.

The configured Price must be EUR 5.00. The API validates the resulting Checkout
Session's amount, currency, line item, payment state, and live/test mode before it
authorises construction. V1 intentionally has no webhook or server-side recovery
store: a paid return without its retained local draft requires manual support.

## Verification

Install the serverless dependencies with `npm ci`, then run the test suites for serverless handlers, publication tooling, navigation and shared interactions with:

```sh
npm test
```

When publishing an investigation, update its register entry, sitemap, social image
metadata and homepage sequence together. Check both desktop and mobile layouts,
light and dark appearance, keyboard focus, touch scrolling and reduced motion.
