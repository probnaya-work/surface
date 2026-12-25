# STUDY — initial architecture

STUDY is a holder's private learning practice within Interior. The working lifecycle is **Learning → Reflection → Knowledge → Research**.

## Integration

| Interior view | Relationship to STUDY |
| --- | --- |
| CURRENT | Entry under Personal practice; curricula lead to sequential sessions. The most recently saved incomplete session is the resume point, falling forward to the next incomplete session. Progress is explicit and self-paced. |
| HELD | Reserved for issued and retained PROBNAYA objects. A learning record can eventually relate to one through an explicit private research relation. |
| HISTORY | Records the holder's relationship history. Learning progress and annotations remain in STUDY. A future deliberate research action may create its own historical event. |
| RELATION | The existing holder identity, representation, standing and session govern STUDY. |

The existing Interior shell, hash routing, paper, Archivo, Geist Mono, rules, register rows, detail-reading layout, theme and mobile navigation are reused. STUDY shares CURRENT's navigation state. The first curriculum is an independent preparatory programme for Warwick's MSc in Neuroscience and Psychology of Mental Health, with five modules and two sequential sessions each. It is a scaffold of study briefs and reading prompts; official module mappings and actual learning sources can be added as they are selected.

## Identity and persistence

Access remains the authority. Its discoverable WebAuthn credential and HttpOnly session cookie identify an active holder. The existing PostgreSQL database stores progress and annotations keyed by its internal holder UUID. All recognized active holders can enter the shared catalogue; each holder has separate private records. The disposable memory implementation serves local development and tests only.

The recognition endpoint continues to expose its existing minimal relation. The dedicated `/api/study` endpoint serves curriculum and progress on GET, plus annotations for the requested session. It uses Access's exact public-origin CORS policy, no-store responses, session expiry and rotation. POST accepts only validated progress or annotation data and a purpose-bound CSRF token derived through the existing Access synchronizer-token mechanism. The STUDY token cannot authorize Access management. The database checks live session and active holder again under the existing holder/session lock order. No client-supplied owner or public identifier participates in authorization.

The capability means scripts executing on `probnaya.work` are trusted with a recognized holder's STUDY records. The rest of Access management remains on the Access origin. Render records with text nodes and keep them out of public builds, localStorage, operational logs and relation fixtures.

## Information model

The initial catalogue is version-controlled in `access/lib/study-curricula.js` and served through Access. Stable curriculum, module, session and material identifiers are independent of their titles and sequence; preserve them when editing or retiring sessions. Session identifiers are unique across curricula, and material identifiers are unique within each session. The service validates these references before writes.

- **Progress** — holder + session, state, resume position and save time; absence expresses an unstarted session.
- **Annotation** — holder + ID, session and material, optional source/page/position, reflection text and creation time. Reflections are personal interpretations. Retried requests with the same ID and content are idempotent.
- **Knowledge** — a concept, claim or model; explicit epistemic basis (personal interpretation or scientific evidence), statement, source session/material and source locator, with an optional link to the originating annotation. Scientific evidence requires a traceable citation in future authoring; a holder's evidence record still requires appraisal.
- **Question** — question or hypothesis with optional links to originating annotation and knowledge. It is a distinct provisional research record.
- **Research relation** — a holder-private link from one annotation, knowledge record or question to a typed stable reference for an existing PROBNAYA research object, with a rationale. The eventual resolver must verify the target and the holder's entitlement to see it.

Migration `005_study.sql` defines all five structures and constrains same-holder links using composite foreign keys. Only progress and annotation access is granted to the runtime in this slice. No reference is written into a public or commissioned research record by STUDY. Knowledge, question and relation creation and review are future explicit holder actions. Interior's commissioned investigations, correspondence and issued-object data are still fixture-backed locally; there is no production research-object resolver to reuse yet.

## Local and release operation

Use the usual Surface static server and Access development server with explicit localhost origins. Run the existing Access migration against an isolated PostgreSQL database before a persistent test. The browser shares Access recognition, including logout and re-entry. No additional services or account setup are required beyond existing Access.

For release, review the new origin trust boundary, apply migration 005 to the existing Access database first, then deploy Access and the Surface together. No production migration or deployment is part of this scaffold.

## Validation (25 December 2026)

On Lenovo under Node 24, Surface passed all 240 tests and Access passed all 170 tests against an isolated PostgreSQL cluster. The STUDY regressions cover origin, session and token enforcement, holder isolation, annotation idempotency, durable records, migration reapplication and same-holder source links. Chromium with a virtual WebAuthn authenticator exercised CURRENT → STUDY → curriculum → session, progress and annotation saves, an Access server restart, resume, completion and the next session, and logout with a private deep link. Desktop (1440 px) and mobile (390 px) were visually checked without horizontal overflow or JavaScript page errors. The local server naturally returned unauthorized responses after logout and a 404 for the Vercel analytics script.

## Imported curricula

The Access-owned catalogue table (migration 006) stores imported editions as session/material JSON with stable source identifiers. Runtime access is read-only and requires the existing authenticated STUDY API. `access/lib/study-import.js` maps schema-version 1.0 documents; the operator inserts the mapped object by curriculum ID using `ON CONFLICT (id) DO NOTHING` and verifies the stored JSON equals the mapped edition. The attached source and mapped content are private operational inputs, never public Git assets. The original source catalogue and its session/material identifiers remain available for existing progress. Imported reflection prompts and research connections are reading materials; personal annotations and research records retain their separate lifecycle.

The first import, Back to Psychology, contains 25 sessions over five modules with 59 reading assignments and 38 sources. The original scaffold remains accessible. The import is idempotent and existing progress remains intact.
