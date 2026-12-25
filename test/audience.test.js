'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../js/site.js'), 'utf8');
const engagement = source.slice(source.indexOf('(function readingEngagement()'));

test('article progress and visible time are counted once, with hidden time excluded', () => {
  const events = [];
  let now = 0;
  let top = 0;
  let sample;
  let change;
  const doc = { hidden: false, querySelector: () => ({ getBoundingClientRect: () => ({ top, bottom: top + 2000, height: 2000 }) }),
    addEventListener: (_, listener) => { change = listener; } };
  vm.runInNewContext(engagement, {
    location: { hostname: 'probnaya.work', pathname: '/investigations/weaver' }, document: doc,
    performance: { now: () => now }, innerHeight: 500, setInterval: handler => { sample = handler; return 1; },
    clearInterval: () => {}, fetch: (_, options) => { events.push(JSON.parse(options.body)); return Promise.resolve(); },
  });
  const tick = n => { for (let i = 0; i < n; i++) { now += 500; sample(); } };
  tick(6);
  top = -500;
  tick(1);
  assert.deepEqual(events.map(e => e.milestone), ['depth_50']);
  doc.hidden = true;
  change();
  tick(200);
  doc.hidden = false;
  change();
  assert.equal(events.length, 1);
  top = -1400;
  tick(174);
  tick(20);
  assert.deepEqual(events.map(e => e.milestone), ['depth_50', 'depth_90', 'visible_30s', 'visible_90s']);
  assert.ok(events.every(e => e.path === '/investigations/weaver'));
});

test('only same-origin, bounded public article events reach the store', async () => {
  const modulePath = require.resolve('../lib/audience');
  require(modulePath);
  const calls = [];
  require.cache[modulePath].exports = { audienceStore: () => ({ record: async (...args) => calls.push(args) }) };
  const handler = require('../api/engagement');
  const valid = { method: 'POST', headers: { origin: 'https://probnaya.work', host: 'probnaya.work' },
    body: { path: '/investigations/weaver', milestone: 'visible_30s' } };
  async function send(req) {
    const res = { setHeader() {}, status(code) { this.code = code; return this; }, json() {}, end() {} };
    await handler(req, res);
    return res.code;
  }
  assert.equal(await send({ ...valid, headers: { origin: 'https://example.com' } }), 403);
  assert.equal(await send({ ...valid, body: { path: '/interior', milestone: 'visible_30s' } }), 400);
  assert.equal(await send({ ...valid, body: { path: '/investigations/weaver', milestone: 'arbitrary' } }), 400);
  assert.equal(await send(valid), 204);
  assert.deepEqual(calls, [['/investigations/weaver', 'visible_30s']]);
});
