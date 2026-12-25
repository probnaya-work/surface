import assert from 'node:assert/strict';
import { randomUUID, randomBytes } from 'node:crypto';
import test from 'node:test';
import postgres from 'postgres';
import { createStudyHandler } from '../api/study.js';
import { enrollmentGrantHash, randomToken } from '../lib/crypto.js';
import { MemoryStore } from '../lib/memory-store.js';
import { PostgresStore } from '../lib/postgres-store.js';
import { applyMigrations } from '../lib/migrations.js';
import { Browser, captureLogger, productionRuntime } from './browser-harness.js';
import { VirtualAuthenticator } from './virtual-authenticator.js';

const sessionId = 'psychological-perspectives';
const progress = { action: 'progress', sessionId, status: 'in_progress', position: 'Chapter 1, page 6' };
const reflection = { action: 'annotation', sessionId, id: randomUUID(), materialId: 'reading', locator: 'Example source, p. 6', body: 'Synthetic personal reflection <script>literal text</script>' };
const origin = 'https://probnaya.work';

async function enroll(runtime, logger) {
  const grant = randomToken();
  const holder = { id: randomUUID(), publicId: 'PROB–H–' + randomBytes(4).toString('hex').toUpperCase(), webauthnUserId: randomToken(), condition: 'pending', createdAt: Date.now(), updatedAt: Date.now() };
  await runtime.store.seedHolder(holder, { id: randomUUID(), holderId: holder.id, tokenHash: enrollmentGrantHash(grant), createdAt: Date.now(), expiresAt: Date.now() + 86_400_000, consumedAt: null });
  const browser = new Browser(runtime, { logger });
  const authenticator = new VirtualAuthenticator();
  assert.equal((await browser.enroll(authenticator, grant)).status, 200);
  return { browser, holder, authenticator };
}

function request(browser, { method = 'GET', body, csrf, headers = {}, session = null } = {}) {
  const handler = createStudyHandler({ runtime: async () => browser.runtime, logger: browser.logger });
  return browser.send({
    method, body,
    headers: { origin, 'sec-fetch-site': 'same-site', ...(csrf ? { 'x-probnaya-study-csrf': csrf } : {}), ...headers },
    handler: (req, res) => handler({ ...req, url: '/api/study' + (session ? '?session=' + session : '') }, res),
  });
}

async function exercise(store) {
  let now = Date.now();
  const runtime = productionRuntime({ store, clock: () => now });
  const logger = captureLogger();
  const a = await enroll(runtime, logger);
  const b = await enroll(runtime, logger);
  const anonymous = new Browser(runtime, { logger });
  assert.equal((await request(anonymous)).status, 401);
  for (const badOrigin of [undefined, 'https://other.probnaya.work', 'https://access.probnaya.work', 'null']) {
    const reject = await request(a.browser, { headers: { origin: badOrigin } });
    assert.equal(reject.status, 403);
    assert.equal(reject.headers.has('access-control-allow-origin'), false);
  }
  assert.equal((await request(a.browser, { headers: { 'sec-fetch-site': 'cross-site' } })).status, 403);
  const preflight = await request(anonymous, { method: 'OPTIONS', headers: { 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type,x-probnaya-study-csrf' } });
  assert.equal(preflight.status, 200);
  assert.equal(preflight.headers.get('access-control-allow-origin'), origin);
  assert.equal((await request(anonymous, { method: 'OPTIONS', headers: { 'access-control-request-method': 'POST', 'access-control-request-headers': 'x-probnaya-csrf' } })).status, 403);
  const read = await request(a.browser);
  assert.equal(read.status, 200);
  assert.equal(read.headers.get('cache-control'), 'no-store, max-age=0');
  assert.equal(read.headers.get('access-control-allow-credentials'), 'true');
  const data = read.body.study;
  assert.equal(data.holder.publicId, a.holder.publicId);
  assert.deepEqual(data.curricula[0].modules.map((module) => module.title), [
    'Foundations of Psychology', 'Neuroscience', 'Mental Health Science',
    'Research Methods and Critical Thinking', 'Academic Readiness',
  ]);
  assert.equal(data.progress.length, 0);
  assert.equal(data.annotations.length, 0);
  assert.equal(JSON.stringify(data).includes(a.holder.id), false);
  const imported = { id: 'imported-test', title: 'Imported test', modules: [{ id: 'module', sessions: [
    { id: 'imported-01', title: 'First', materials: [{ id: 'lesson', title: 'Lesson', text: 'Synthetic' }] },
    { id: 'imported-02', title: 'Second', materials: [{ id: 'lesson', title: 'Lesson', text: 'Synthetic' }] },
  ] }] };
  if (store instanceof MemoryStore) store.studyCurricula.push(imported);
  else await store.sql`INSERT INTO study_curricula (id, catalogue) VALUES (${imported.id}, ${store.sql.json(imported)}) ON CONFLICT (id) DO NOTHING`;
  const importedRead = await request(a.browser, { session: 'imported-01' });
  assert.equal(importedRead.status, 200);
  assert.equal(importedRead.body.study.curricula[0].modules[0].sessions[1].id, 'imported-02');
  assert.equal((await request(a.browser, { session: 'imported-02' })).status, 200);


  const write = (body, csrf = data.csrf, browser = a.browser) => request(browser, { method: 'POST', body, csrf });
  assert.equal((await write(progress, a.browser.csrf)).status, 403, 'Access CSRF is unusable');
  assert.equal((await request(a.browser, { method: 'POST', body: progress })).status, 403, 'CSRF required');
  assert.equal((await a.browser.post('logout', {}, { csrf: data.csrf })).status, 403, 'STUDY token cannot alter Access');
  assert.equal((await write(progress, data.csrf, b.browser)).status, 403, 'token cannot cross holders');
  assert.equal((await write({ ...progress, holderId: b.holder.id })).status, 400);
  assert.equal((await write({ ...progress, sessionId: 'unknown' })).status, 400);
  assert.equal((await write({ ...reflection, materialId: 'unknown' })).status, 400);
  assert.equal((await write({ ...reflection, body: '   ' })).status, 400);
  assert.equal((await write(progress)).status, 200);
  assert.equal((await write(reflection)).status, 200);
  assert.equal((await write(reflection)).status, 200, 'lost response safe retry');
  assert.equal((await write({ ...reflection, body: 'Different content' })).status, 409);
  const latest = (await request(a.browser, { session: sessionId })).body.study;
  assert.equal(latest.progress[0].position, progress.position);
  assert.equal(latest.progress[0].status, 'in_progress');
  assert.equal(latest.annotations.length, 1);
  assert.equal(latest.annotations[0].body, reflection.body);
  assert.equal((await request(a.browser)).body.study.annotations.length, 0);
  assert.equal((await request(a.browser, { session: 'nervous-system' })).body.study.annotations.length, 0);
  const bRead = (await request(b.browser, { session: sessionId })).body.study;
  assert.deepEqual(bRead.annotations, []);
  assert.deepEqual(bRead.progress, []);
  assert.equal((await write({ ...reflection, body: 'Second holder' }, bRead.csrf, b.browser)).status, 200);
  assert.equal((await request(a.browser, { session: sessionId })).body.study.annotations[0].body, reflection.body);
  assert.equal((await write({ ...progress, status: 'complete' })).status, 200);

  now += 16 * 60_000;
  const rotated = (await request(a.browser, { session: sessionId })).body.study;
  assert.notEqual(rotated.csrf, data.csrf);
  assert.equal((await write(progress)).status, 403);
  assert.equal(rotated.progress[0].status, 'complete');
  assert.equal((await a.browser.status()).status, 200);
  assert.equal((await a.browser.post('logout')).status, 200);
  assert.equal((await request(a.browser, { session: sessionId })).status, 401);
  assert.equal((await write(progress, rotated.csrf)).status, 401);
  assert.equal((await a.browser.present(a.authenticator, a.holder.webauthnUserId)).status, 200);
  const returned = (await request(a.browser, { session: sessionId })).body.study;
  assert.equal(returned.annotations[0].body, reflection.body);
  assert.equal(returned.progress[0].status, 'complete');
  assert.ok(logger.lines.every((line) => !line.includes('Synthetic personal reflection') && !line.includes(data.csrf)));
  return { runtime, a, b };
}

test('STUDY uses Access authority and holder-private, material-scoped records', async () => {
  await exercise(new MemoryStore());
});

const databaseURL = process.env.ACCESS_TEST_DATABASE_URL;
test('STUDY migration and persistent PostgreSQL records', { skip: !databaseURL }, async () => {
  const admin = postgres(databaseURL, { max: 1, onnotice: () => {} });
  const schema = 'access_study_' + randomBytes(8).toString('hex');
  const url = new URL(databaseURL);
  url.searchParams.set('search_path', schema);
  await admin`CREATE SCHEMA ${admin(schema)}`;
  const store = new PostgresStore(url.toString());
  try {
    await applyMigrations(store.sql);
    await applyMigrations(store.sql); // idempotent on an established Access database
    const { a, b } = await exercise(store);
    const reopened = new PostgresStore(url.toString());
    try {
      const sessionToken = a.browser.jar.get('__Host-probnaya_session');
      const auth = await a.browser.runtime.service.authenticated(sessionToken);
      const records = await reopened.readStudy({ holderId: a.holder.id, tokenHash: auth.tokenHash, sessionId });
      assert.equal(records.annotations[0].body, reflection.body);
      assert.equal(records.progress[0].status, 'complete');
      assert.equal(await reopened.readStudy({ holderId: b.holder.id, tokenHash: auth.tokenHash, sessionId }), null);
      const knowledgeId = randomUUID();
      await reopened.sql`INSERT INTO study_knowledge (holder_id,id,kind,basis,statement,source_session_id,source_material_id,source_locator,annotation_id,created_at)
        VALUES (${a.holder.id},${knowledgeId},'claim','personal_interpretation','Synthetic claim',${sessionId},'reading','p. 6',${reflection.id},now())`;
      await assert.rejects(reopened.sql`INSERT INTO study_questions (holder_id,id,kind,statement,knowledge_id,created_at)
        VALUES (${b.holder.id},${randomUUID()},'hypothesis','Synthetic hypothesis',${knowledgeId},now())`, (error) => error.code === '23503');
    } finally { await reopened.close(); }
  } finally {
    await store.close();
    await admin`DROP SCHEMA ${admin(schema)} CASCADE`;
    await admin.end();
  }
});
