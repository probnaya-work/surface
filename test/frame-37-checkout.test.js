'use strict';

const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const handler = require('../api/frame-37.js');

const ATTEMPT = '123e4567-e89b-42d3-a456-426614174000';
const ID = 'cs_test_a12345678901234567890';
const API = 'https://api.stripe.com/v1/checkout/sessions';
const PAGE = 'https://probnaya.work/frame-37/checkout';
const CREATE = { action: 'create-checkout', attemptId: ATTEMPT, amount: 300 };
const VERIFY = { ...CREATE, action: 'verify-support', sessionId: ID };
const TYPE = { 'content-type': 'application/json; charset=utf-8' };
const checkout = id => 'https://checkout.stripe.com/c/pay/' + id + '#opaque';
const calls = [];
let reply;

function session({ paid = false, live = false, amount = 300 } = {}) {
  const id = live ? ID.replace('test', 'live') : ID;
  return {
    id, object: 'checkout.session', url: paid ? null : checkout(id), mode: 'payment', livemode: live,
    status: paid ? 'complete' : 'open', payment_status: paid ? 'paid' : 'unpaid',
    amount_total: amount, currency: 'eur', client_reference_id: ATTEMPT,
    metadata: { protocol: 'FRAME37-SET/1', attempt_id: ATTEMPT, amount: String(amount) },
  };
}

beforeEach(t => {
  process.env.STRIPE_SECRET_KEY = 'sk_test_example';
  process.env.STRIPE_LIVEMODE = 'false';
  delete process.env.VERCEL_ENV;
  delete process.env.FRAME37_LIVE_ENABLED;
  process.env.FRAME37_PUBLIC_URL = PAGE;
  calls.length = 0;
  reply = () => ({ ok: true, json: async () => session() });
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, ...options });
    return reply();
  });
});

async function request(body, status, overrides = {}) {
  const res = {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.code = code; return this; },
    json(value) { this.body = value; },
  };
  await handler({ method: 'POST', headers: TYPE, body, ...overrides }, res);
  assert.equal(res.code, status);
  if (status !== 200) {
    assert.ok(res.body.error);
    assert.equal(res.body.paid, undefined);
    assert.equal(res.body.checkoutUrl, undefined);
  }
  return res;
}

test('accepts bounded JSON POST only, never caches payment responses', async () => {
  const res = await request(CREATE, 405, { method: 'GET' });
  assert.equal(res.headers.Allow, 'POST');
  assert.match(res.headers['Cache-Control'], /no-store/);
  assert.equal(res.headers['Referrer-Policy'], 'no-referrer');
  for (const type of [undefined, 'text/plain', 'application/jsonp', 'multipart/form-data']) {
    await request(CREATE, 415, { headers: { 'content-type': type } });
  }
  await request(CREATE, 413, { headers: { ...TYPE, 'content-length': '99999' } });
  await request({ ...CREATE, image: 'x'.repeat(5000) }, 413);
  await request('not JSON', 400);
  await request(null, 400);
  await request([CREATE], 400);
  assert.equal(calls.length, 0);
});

test('rejects invalid cents, identifiers, private data and checkout overrides before calling Stripe', async () => {
  for (const body of [CREATE, VERIFY]) {
    for (const amount of ['300', 0, -300, 49, 100000000, 100.1, null, true, undefined]) {
      await request({ ...body, amount }, 400);
    }
    for (const attemptId of ['', ATTEMPT.replace('42d3', '12d3'), ATTEMPT + '&x', [ATTEMPT]]) {
      await request({ ...body, attemptId }, 400);
    }
    for (const field of ['photo', 'mask', 'lines', 'note', 'price', 'currency', 'success_url', 'cancel_url', 'paid']) {
      await request({ ...body, [field]: 'x' }, 400);
    }
  }
  await request({ ...CREATE, sessionId: ID }, 400);
  await request({ ...CREATE, action: 'verify-issuance' }, 400);
  for (const sessionId of [undefined, 'cs_test_', ID + '/more', ID + '?expand=1', [ID]]) {
    await request({ ...VERIFY, sessionId }, 400);
  }
  await request({ ...VERIFY, sessionId: session({ live: true }).id }, 409);
  assert.equal(calls.length, 0);
});

test('creates an idempotent, one-time EUR checkout with server-owned returns', async () => {
  for (const amount of [50, 300, 99999999]) {
    reply = () => ({ ok: true, json: async () => session({ amount }) });
    const res = await request({ ...CREATE, amount }, 200);
    assert.deepEqual(res.body, { checkoutUrl: checkout(ID), sessionId: ID });
    const { url, headers, method, body, redirect } = calls.at(-1);
    assert.equal(url, API);
    assert.equal(method, 'POST');
    assert.equal(redirect, 'error');
    assert.equal(headers.Authorization, 'Bearer sk_test_example');
    assert.equal(headers['Stripe-Version'], '2026-12-16.endive');
    assert.equal(headers['Idempotency-Key'], 'frame37-set:' + ATTEMPT);
    assert.equal(headers['Content-Type'], 'application/x-www-form-urlencoded');
    assert.deepEqual(Object.fromEntries(body), {
      mode: 'payment',
      success_url: PAGE + '?session_id={CHECKOUT_SESSION_ID}&amount=' + amount + '&attemptId=' + ATTEMPT,
      cancel_url: PAGE + '?checkout=cancelled',
      client_reference_id: ATTEMPT,
      integration_identifier: 'frame37_rpxnsvto',
      'adaptive_pricing[enabled]': 'false',
      'line_items[0][quantity]': '1',
      'line_items[0][price_data][currency]': 'eur',
      'line_items[0][price_data][unit_amount]': String(amount),
      'line_items[0][price_data][product_data][name]': 'Frame 37 · Full set',
      'line_items[0][price_data][product_data][description]': 'PROBNAYA · Print PDFs, a gallery, a preview and a printing guide.',
      'metadata[protocol]': 'FRAME37-SET/1',
      'metadata[attempt_id]': ATTEMPT,
      'metadata[amount]': String(amount),
    });
  }
});

test('returns only the confirmed amount following a server-to-server retrieval', async () => {
  reply = () => ({ ok: true, json: async () => ({ ...session({ paid: true }), customer: 'private' }) });
  assert.deepEqual((await request(VERIFY, 200)).body, { paid: true, amount: 300 });
  assert.equal(calls[0].method, 'GET');
  assert.equal(calls[0].url, API + '/' + ID);
  assert.equal(calls[0].headers['Idempotency-Key'], undefined);
  assert.equal(calls[0].body, undefined);
  await request({ ...VERIFY, amount: 301 }, 409);
  await request({ ...VERIFY, attemptId: ATTEMPT.replace('123e', '223e') }, 409);
  await request({ ...VERIFY, sessionId: ID + '1' }, 409);
});

test('fails closed on wrong product, amount, attempt, currency, mode or state', async () => {
  const { metadata } = session();
  for (const paid of [false, true]) {
    for (const change of [
      { object: 'charge' }, { id: 'cs_test_' }, { id: session({ live: true }).id },
      { livemode: true }, { mode: 'subscription' }, { amount_total: 301 }, { currency: 'usd' },
      { status: 'expired' }, { payment_status: 'no_payment_required' }, { client_reference_id: 'other' },
      { metadata: null }, { metadata: { ...metadata, protocol: 'MPA-ISSUANCE/1' } },
      { metadata: { ...metadata, amount: '299' } }, { metadata: { ...metadata, attempt_id: 'other' } },
      { payment_status: paid ? 'unpaid' : 'paid' }, { status: paid ? 'open' : 'complete' },
    ]) {
      reply = () => ({ ok: true, json: async () => ({ ...session({ paid }), ...change }) });
      await request(paid ? VERIFY : CREATE, paid ? 409 : 502);
    }
  }
});

test('only redirects to the matching Stripe-hosted session', async () => {
  for (const route of ['c', 'g']) {
    const url = checkout(ID).replace('/c/pay/', '/' + route + '/pay/');
    reply = () => ({ ok: true, json: async () => ({ ...session(), url }) });
    assert.equal((await request(CREATE, 200)).body.checkoutUrl, url);
  }
  for (const url of [null, checkout(ID + '1'), checkout(ID).replace('https:', 'http:'),
    checkout(ID).replace('/c/pay/', '/g/pay/o'), checkout(ID).replace('/c/pay/', '/fake/pay/'),
    checkout(ID).replace('.com', '.com.evil.test'), checkout(ID).replace('.com', '.com@evil.test'),
    checkout(ID).replace('.com', '.com:8080'), 'https://checkout.stripe.com/other']) {
    reply = () => ({ ok: true, json: async () => ({ ...session(), url }) });
    await request(CREATE, 502);
  }
});

test('permits a configured localhost return only in test mode', async () => {
  delete process.env.FRAME37_PUBLIC_URL;
  await request(CREATE, 503);
  const local = 'http://localhost:4173/frame-37/checkout.html';
  process.env.FRAME37_PUBLIC_URL = local;
  await request(CREATE, 200);
  assert.equal(calls[0].body.get('cancel_url'), local + '?checkout=cancelled');
  for (const page of [local + '?x', local + '#', 'http://example.org/frame-37/checkout',
    'https://user@example.org/frame-37/checkout', '/frame-37/checkout', 'https://probnaya.work/other']) {
    process.env.FRAME37_PUBLIC_URL = page;
    await request(CREATE, 503);
  }
  assert.equal(calls.length, 1);
});

test('requires a matching secret, explicit mode and production opt-in for live payments', async () => {
  delete process.env.STRIPE_LIVEMODE;
  await request(CREATE, 503);
  process.env.STRIPE_LIVEMODE = 'true';
  await request(CREATE, 503);
  process.env.STRIPE_SECRET_KEY = 'sk_live_example';
  process.env.VERCEL_ENV = 'production';
  await request(CREATE, 503);
  process.env.FRAME37_LIVE_ENABLED = 'true';
  process.env.VERCEL_ENV = 'preview';
  await request(CREATE, 503);
  process.env.VERCEL_ENV = 'production';
  process.env.FRAME37_PUBLIC_URL = 'http://localhost:4173/frame-37/checkout.html';
  await request(CREATE, 503);
  delete process.env.FRAME37_PUBLIC_URL;
  await request(VERIFY, 409);
  assert.equal(calls.length, 0);
  reply = () => ({ ok: true, json: async () => session({ live: true }) });
  await request(CREATE, 200);
  assert.equal(calls[0].body.get('cancel_url'), PAGE + '?checkout=cancelled');
  process.env.STRIPE_LIVEMODE = 'false';
  await request(CREATE, 503);
});

test('never exposes provider errors or returns success on transport failure', async () => {
  for (const failure of [
    () => { throw new Error('private'); },
    () => ({ ok: false, json: async () => ({ error: 'private' }) }),
    () => ({ ok: true, json: async () => { throw new Error('private'); } }),
  ]) {
    reply = failure;
    for (const body of [CREATE, VERIFY]) {
      const res = await request(body, 502);
      assert.doesNotMatch(JSON.stringify(res.body), /private|sk_test/);
    }
  }
});
