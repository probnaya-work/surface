'use strict';

// Only aggregate hourly counts are persisted. Atomic increments avoid lost readings.
const { neon } = require('@neondatabase/serverless');

function audienceStore(url = process.env.AUDIENCE_DATABASE_URL) {
  if (!url) return null;
  const sql = neon(url);
  return {
    async record(path, milestone) {
      await sql`INSERT INTO audience_hourly (bucket, path, milestone, count)
        VALUES (date_trunc('hour', CURRENT_TIMESTAMP), ${path}, ${milestone}, 1)
        ON CONFLICT (bucket, path, milestone) DO UPDATE
        SET count = audience_hourly.count + 1`;
    },
    async observationCounts() {
      const rows = await sql`SELECT path, SUM(count)::bigint AS count
        FROM audience_hourly WHERE milestone = 'observation_read' GROUP BY path`;
      return Object.fromEntries(rows.map(row => [row.path.split('/').pop(), Number(row.count)]));
    },
  };
}

module.exports = { audienceStore };
