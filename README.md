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
- `/frame-37/` turns photos, illustrations and drawn marks into a diptych or a series of three prints. See [Frame 37](#frame-37) below.
- `js/apparatus.js` runs the canvas simulations.
- `investigations.html` is the published research register with topic and format filters. Each investigation has its own page in `investigations/`.
- `js/reading-plane.js` powers the five latest investigations on the homepage, in register order.
- `js/theme.js` initializes the System, Light and Dark appearance before styles load, and stores explicit preferences locally.
- `js/site.js` contains shared page behavior.
- `api/intake.js` accepts investigation enquiries.
- `api/observations.js` receives Observations and delivers each one to the PROBNAYA mailbox; `js/observation-attachment.js` prepares one attachment in the browser. See `docs/observations.md`. Publishing is a terminal workflow (`npm run observation:new`, `:validate`, `:preview`, `:publish`); see `docs/observations-publishing.md`.
- `api/machine-portrait.js` creates and directly verifies hosted Stripe Checkout Sessions for Machine Portrait issuance.
- `api/frame-37.js` creates and verifies one-time Stripe payments at the price a visitor chooses for Frame 37.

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

## Frame 37

Open `/frame-37/` on the local server. Together opens with two photographs
from [The Horse in Motion](https://commons.wikimedia.org/wiki/File:The_Horse_in_Motion_high_res.jpg)
by Eadweard Muybridge (1878, public domain). The horse stands still on
the left (view 12) and gallops on the right (view 8). Both poses alternate
along the shared red line. Choose Left photo or Right photo to replace either.
The two samples have photo reveal enabled. A new upload always starts
with reveal off, including when it replaces a sample.

The samples in `frame-37/samples.js` include the framed 900 × 600 JPEGs
and precomputed 240 × 160 masks. Both came from the studio using Dark ink,
Fit and Edge 178. Opening the studio requires no inference. Previously
saved editions retain their masks.

Follow the thread magnifies both impressions at the join. Separate and
Join prints adjust the preview. Hang the diptych with its inner trim edges
together, left first. Each print is 50 × 70 cm with 3 mm bleed.

Solo takes the left image through Trace, Crossing and Return. Details
appear on the thread in Crossing and on every figure in Return. All
printed bands consist of the cutouts, including the coloured thread.
The renderer skips crowded impressions where strands fold over each other.
The 37th step adds the captions without covering any of the impressions.

Hover over a print or drag a finger across it to view the actual vector
contours. One loupe can move between joined prints. Choose Loupe to
adjust magnification. On a focused print, use the arrows to move and
Enter to inspect a detail. Tap or click for the same close-up. The title
opens the full sheet. Open frame 37 shows the silhouette or the permitted
photo separately. In Together the other image is available in that dialog.
The same interactions work in the offline HTML gallery.

In either mode, open an image slot. Drop a photograph onto the pad or
choose a transparent drawing. The studio finds the subject in a local worker.
Model files load from [the vendor folder](frame-37/vendor/SOURCES.md) only for
opaque images. No upload endpoint is involved.

Check the silhouette below the image before making the prints. Fit preserves
the whole frame. Portrait starts with the upper part of the subject and allows
panning. Edge adjusts the boundary. Detail at zero produces a solid cutout.
Use Dark ink or Light ink for scans or when detection misses the subject.

A saved variation keeps the framed JPEG in local browser storage. The exported
HTML and ZIP include a user's photograph only when its maker selects
**Reveal the photo in frame 37**. Print PDFs always use vector paths.
Old JPEG-only favourites use a contrast cutout until the photo is reimported.

**Full set** downloads a ZIP with an offline gallery, Preview.png and the
two or three numbered posters in `Print PDFs/`. The single-page A4 guide
`00 Printing Guide.pdf` sits separately at the root and matches the hanging
order for the mode. Regenerate the two embedded guides after copy or diagram
changes with `python3 scripts/frame-37-guides.py` using ReportLab 4.4.10.
Serving the page and downloading the set require no Python tools.

### Name your price

**Name your price** next to **Save variation** jumps to the price selector
below the files. Every price includes the same full set. At **€0**, **Full set**
downloads the ZIP locally. **€3** is preselected. **Other** accepts a custom
price in euros with a decimal point or comma. Paid prices start at €0.50.

For a positive price, **Continue** opens a summary and sends a random attempt
ID and the amount in cents to `/api/frame-37`. **Continue to Stripe** opens
Checkout in another tab. The studio, source files and note stay in the
original tab. The return page clears its query before site analytics and
checks the session against Stripe before confirming payment. All downloads
remain available in the studio throughout. The standalone preview shows the
summary without connecting to Stripe.

The function shares `STRIPE_SECRET_KEY` and `STRIPE_LIVEMODE` with Machine
Portrait. It sets an inline EUR price for a single payment. Its metadata,
attempt ID and return page belong to Frame 37. Leave `STRIPE_PRICE_ID` and
`MPA_PUBLIC_URL` untouched.

- For a test deployment use test credentials, `STRIPE_LIVEMODE=false` and
  `FRAME37_PUBLIC_URL` pointing to the test server's `/frame-37/checkout` or
  `/frame-37/checkout.html` on HTTPS or loopback. The server must serve both
  the page and the API. Use a separate test environment from the live site.
- Live Checkout requires production on Vercel, a live key, `STRIPE_LIVEMODE=true`
  and `FRAME37_LIVE_ENABLED=true`. Live returns are fixed to
  `https://probnaya.work/frame-37/checkout`. Leave `FRAME37_PUBLIC_URL` unset.
  The endpoint refuses live requests in other environments.

## Verification

Install the serverless dependencies with `npm ci`, then run the test suites for serverless handlers, publication tooling, navigation and shared interactions with:

```sh
npm test
```

When publishing an investigation, update its register entry, sitemap, social image
metadata and homepage sequence together. Check both desktop and mobile layouts,
light and dark appearance, keyboard focus, touch scrolling and reduced motion.
