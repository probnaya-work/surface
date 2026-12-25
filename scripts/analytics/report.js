'use strict';

// Weekly, read-only report. Requires the existing Vercel login on the host.
const { promisify } = require('node:util');
const { execFile } = require('node:child_process');
const { neon } = require('@neondatabase/serverless');
const run = promisify(execFile);
const zone = 'Europe/Lisbon';
const hourMs = 3600000;
const end = new Date(Math.floor(Date.now() / hourMs) * hourMs);
const start = new Date(end.getTime() - 7 * 24 * hourMs);
const previous = new Date(start.getTime() - 7 * 24 * hourMs);
const metric = 'vercel.analytics_pageview.count';
const count = 'vercel_analytics_pageview_count_sum';
const unique = 'vercel_analytics_pageview_count_unique_visitor_id';
const filter = "request_hostname eq 'probnaya.work' and is_bot eq 'false'";
const fmt = new Intl.DateTimeFormat('ru-RU', { timeZone: zone, day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const localHour = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', hourCycle: 'h23' });
const localDay = new Intl.DateTimeFormat('ru-RU', { timeZone: zone, weekday: 'short' });

async function query(aggregation, from = start, until = end, group, granularity = '1d') {
  const args = ['exec', '--yes', '--package=vercel@59.7.0', '--', 'vercel', 'metrics', metric,
    '-p', 'surface', '--scope', 'aleksandrmalinins-projects', '--prod', '--since', from.toISOString(),
    '--until', until.toISOString(), '-a', aggregation, '-g', granularity,
    '--bucket-timezone', zone, '-f', filter, '--json', '--non-interactive'];
  if (group) {
    for (const dimension of [].concat(group)) args.push('--group-by', dimension);
    args.push('--limit', '100');
  }
  const { stdout } = await run('npm', args, { maxBuffer: 8 * 1024 * 1024, timeout: 90000 });
  const result = JSON.parse(stdout);
  if (result.error || !Array.isArray(result.summary) || !Array.isArray(result.data)) throw new Error('Vercel metrics unavailable');
  return result;
}

// The free analytics API coarsens seven-day queries to four-hour buckets.
// Fetch seven 24-hour windows, validate granularity and exclude boundary rows.
async function hourlyRows() {
  const windows = Array.from({ length: 7 }, (_, day) => {
    const from = new Date(start.getTime() + day * 24 * hourMs);
    const until = new Date(from.getTime() + 24 * hourMs);
    return query('sum', from, until, null, '1h').then(result => {
      if (result.query.granularity.hours !== 1) throw new Error('Hourly granularity unavailable');
      return result.data.filter(row => new Date(row.timestamp) >= from && new Date(row.timestamp) < until);
    });
  });
  return (await Promise.all(windows)).flat();
}

const total = (result, key) => result.summary.reduce((sum, row) => sum + (row[key] || 0), 0);
const ranked = (result, field, key = unique) => result.summary
  .map(row => [String(row[field] || 'не определено'), row[key] || 0])
  .filter(([, value]) => value > 0).sort((a, b) => b[1] - a[1]);
const display = (items, max = 5) => items.slice(0, max).map(([label, value]) => `${label} — ${value}`).join(', ') || 'нет данных';

async function main() {
  const [visitors, views, prev, paths, hourly, country, device, refer, pageCountry, pageDevice] = await Promise.all([
    query('unique/visitor_id'), query('sum'), query('unique/visitor_id', previous, start),
    query('unique/visitor_id', start, end, 'request_path'), hourlyRows(),
    query('unique/visitor_id', start, end, 'country'), query('unique/visitor_id', start, end, 'device_type'),
    query('unique/visitor_id', start, end, 'referrer_hostname'),
    query('unique/visitor_id', start, end, ['request_path', 'country']),
    query('unique/visitor_id', start, end, ['request_path', 'device_type']),
  ]);
  const hourCounts = Object.fromEntries(Array.from({ length: 24 }, (_, i) => [String(i).padStart(2, '0'), 0]));
  const dayCounts = {};
  for (const row of hourly) {
    const date = new Date(row.timestamp);
    const value = row[count] || 0;
    hourCounts[localHour.format(date)] += value;
    const day = localDay.format(date);
    dayCounts[day] = (dayCounts[day] || 0) + value;
  }
  const hours = Object.entries(hourCounts).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  const days = Object.entries(dayCounts).sort((a, b) => b[1] - a[1]);
  const pages = ranked(paths, 'request_path');
  const articles = pages.filter(([path]) => /^\/(investigations\/|observations\/)/.test(path));
  const current = total(visitors, unique);
  const prior = total(prev, unique);
  const lines = [
    `PROBNAYA — аудитория сайта`,
    `${fmt.format(start)} — ${fmt.format(end)} (Лиссабон)`,
    `Посетители: ${current} (предыдущие 7 дней: ${prior}). Просмотры: ${total(views, count)}.`,
    `Популярные страницы (посетители): ${display(pages)}.`,
    `Материалы (посетители): ${display(articles, 8)}.`,
    `Часы активности (просмотры за этот час во все дни): ${display(hours.map(([h, n]) => [h + ':00', n]))}.`,
    `Дни недели (просмотры): ${display(days, 7)}.`,
    `Страны (посетители): ${display(ranked(country, 'country'))}.`,
    `Устройства (посетители): ${display(ranked(device, 'device_type'))}.`,
    `Источники (посетители): ${display(ranked(refer, 'referrer_hostname'))}.`,
  ];
  for (const [path] of articles.slice(0, 3)) {
    const relevant = result => ({ summary: result.summary.filter(row => row.request_path === path) });
    lines.push(`${path}: страны — ${display(ranked(relevant(pageCountry), 'country'), 3)}; устройства — ${display(ranked(relevant(pageDevice), 'device_type'), 3)}.`);
  }
  try {
    const sql = neon(process.env.AUDIENCE_DATABASE_URL);
    const data = await sql`SELECT path, milestone, SUM(count)::bigint AS count FROM audience_hourly
      WHERE bucket >= ${start.toISOString()} AND bucket < ${end.toISOString()} GROUP BY path, milestone ORDER BY path, milestone`;
    const grouped = {};
    for (const row of data) (grouped[row.path] ||= {})[row.milestone] = Number(row.count);
    lines.push('Вовлечённость (события, по открытиям материалов):');
    for (const [path, events] of Object.entries(grouped)) {
      lines.push(`${path}: видимость 30/90 с — ${events.visible_30s || 0}/${events.visible_90s || 0}, глубина 50/90% — ${events.depth_50 || 0}/${events.depth_90 || 0}${events.observation_read ? `, чтения Observations — ${events.observation_read}` : ''}.`);
    }
    if (!data.length) lines.push('Новые события пока отсутствуют.');
  } catch {
    lines.push('Вовлечённость: хранилище недоступно, данные не проверены.');
  }
  lines.push('Анонимные агрегаты. Часы и дни показывают просмотры, посетители по разрезам могут пересекаться.');
  lines.push('https://vercel.com/aleksandrmalinins-projects/surface/analytics');
  console.log(lines.join('\n'));
}
main().catch(error => { console.error('Audience report failed:', error.name); process.exitCode = 1; });
