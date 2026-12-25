# Audience analytics

PROBNAYA uses anonymous Vercel Web Analytics for pageviews, visitor estimates, referrers, countries and devices. The separate `probnaya-audience` Neon resource is on the free plan, connected to the Surface project using `AUDIENCE_DATABASE_URL`. It stores hourly aggregate counts only, without cookies, visitor identifiers, IP addresses, or account details.

## Reading signals

The public article pages (`/investigations/<slug>` and `/observations/<number>`) send four independent milestones per opening: 30 and 90 seconds of article-visible foreground time, and 50% and 90% maximum viewport depth after at least three visible seconds. These are engagement signals. They do not measure gaze, comprehension, or distinct readers across page openings. The site sends the public article path and milestone only; the database uses the server clock in UTC. The existing public Observation counter retains its one-browser-per-day rule and uses atomic increments in Neon.

The legacy Vercel Blob store was suspended on 25 December 2026 after the account exceeded its limits. The earlier confirmed totals of 11 and 14 remain in `api/views.js`; data in the suspended blob has not been recovered. Until it can be recovered, the public counts for 001 and 002 explicitly display a lower bound. No historical engagement milestones have been inferred.

## Schema

The separate resource was initialized with:

```sql
CREATE TABLE IF NOT EXISTS audience_hourly (
  bucket timestamptz NOT NULL,
  path text NOT NULL CHECK (length(path) <= 160),
  milestone text NOT NULL CHECK (milestone IN ('observation_read','visible_30s','visible_90s','depth_50','depth_90')),
  count bigint NOT NULL CHECK (count >= 0),
  PRIMARY KEY (bucket,path,milestone)
);
```

## Weekly report

`node --env-file=.env.audience-report scripts/analytics/report.js` reads the last seven completed hours-aligned days and the preceding seven-day visitor count. The private environment file on the Lenovo host contains only the audience connection string. The existing Vercel CLI login provides pageview metrics. Querying seven separate 24-hour windows preserves one-hour resolution on the free tier. Hours use Europe/Lisbon. All dimensions are aggregate; per-page or per-country visitor totals can overlap. Reading counts begin at the live deployment of the new code.
