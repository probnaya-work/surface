'use strict';

const SESSIONS = 'https://api.stripe.com/v1/checkout/sessions';
const STRIPE_API_VERSION = '2026-12-16.endive';
const PROTOCOL = 'FRAME37-SET/1';
const SUPPORT_PAGE = 'https://probnaya.work/frame-37/checkout';
const ATTEMPT = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SESSION = /^cs_(test|live)_[A-Za-z0-9]{10,200}$/;
const MAX_BYTES = 1024;

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const headers = req.headers || {};
  const type = headers['content-type'] || headers['Content-Type'];
  if (typeof type !== 'string' || !/^application\/json(?:\s*;\s*charset\s*=\s*(?:utf-8|"utf-8"))?$/i.test(type.trim())) {
    return res.status(415).json({ error: 'Expected JSON', code: 'unsupported_media_type' });
  }

  const tooLarge = () => res.status(413).json({ error: 'Request is too large', code: 'payload_too_large' });
  if (Number(headers['content-length'] ?? headers['Content-Length']) > MAX_BYTES) return tooLarge();
  let input;
  try {
    input = req.body;
    if (Buffer.byteLength(JSON.stringify(input) || '') > MAX_BYTES) return tooLarge();
  } catch {
    return res.status(400).json({ error: 'Malformed JSON', code: 'malformed_json' });
  }
  if (!validRequest(input)) {
    return res.status(400).json({ error: 'Invalid support request', code: 'invalid_request' });
  }

  const config = configuration();
  if (!config) {
    return res.status(503).json({ error: 'Checkout is unavailable', code: 'configuration_unavailable' });
  }
  try {
    if (input.action === 'create-checkout') {
      const session = await createCheckout(config, input);
      if (!matches(session, config, input) || session.status !== 'open' ||
          session.payment_status !== 'unpaid' || !validCheckoutUrl(session)) {
        return res.status(502).json({ error: 'Invalid Checkout session', code: 'invalid_checkout_session' });
      }
      return res.status(200).json({ checkoutUrl: session.url, sessionId: session.id });
    }

    if (modeOf(input.sessionId) === config.livemode) {
      const session = await stripe(config, '/' + input.sessionId);
      if (matches(session, config, input) && session.id === input.sessionId &&
          session.status === 'complete' && session.payment_status === 'paid') {
        return res.status(200).json({ paid: true, amount: input.amount });
      }
    }
    return res.status(409).json({ error: 'Payment could not be confirmed', code: 'payment_unconfirmed' });
  } catch {
    return res.status(502).json({ error: 'Payment service temporarily unavailable', code: 'stripe_unavailable' });
  }
};

function validRequest(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return false;
  const keys = ['action', 'attemptId', 'amount'];
  if (input.action === 'verify-support') {
    if (typeof input.sessionId !== 'string' || !SESSION.test(input.sessionId)) return false;
    keys.push('sessionId');
  } else if (input.action !== 'create-checkout') return false;
  return Object.keys(input).length === keys.length && keys.every(key => Object.hasOwn(input, key)) &&
    typeof input.attemptId === 'string' && ATTEMPT.test(input.attemptId) &&
    Number.isInteger(input.amount) && input.amount >= 50 && input.amount <= 99999999;
}

function configuration() {
  const { STRIPE_LIVEMODE, STRIPE_SECRET_KEY, FRAME37_PUBLIC_URL, FRAME37_LIVE_ENABLED, VERCEL_ENV } = process.env;
  const livemode = STRIPE_LIVEMODE === 'true';
  if (!livemode && STRIPE_LIVEMODE !== 'false') return null;
  const key = /^(?:sk|rk)_(live|test)_[a-zA-Z0-9]+$/.exec(STRIPE_SECRET_KEY);
  if (!key || (key[1] === 'live') !== livemode) return null;
  if (!livemode && !FRAME37_PUBLIC_URL) return null;
  const page = FRAME37_PUBLIC_URL ?? SUPPORT_PAGE;
  if (livemode && (VERCEL_ENV !== 'production' || FRAME37_LIVE_ENABLED !== 'true' || page !== SUPPORT_PAGE)) return null;
  if (page !== SUPPORT_PAGE) {
    let url;
    try { url = new URL(page); } catch { return null; }
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (url.protocol !== 'https:' && !(loopback && url.protocol === 'http:')) return null;
    if (page !== url.origin + '/frame-37/checkout' && page !== url.origin + '/frame-37/checkout.html') return null;
  }
  return { secret: STRIPE_SECRET_KEY, livemode, page };
}

function createCheckout(config, { amount, attemptId }) {
  const form = new URLSearchParams({
    mode: 'payment',
    success_url: config.page + '?session_id={CHECKOUT_SESSION_ID}&amount=' + amount + '&attemptId=' + attemptId,
    cancel_url: config.page + '?checkout=cancelled',
    client_reference_id: attemptId,
    integration_identifier: 'frame37_rpxnsvto',
    'adaptive_pricing[enabled]': 'false',
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'eur',
    'line_items[0][price_data][unit_amount]': String(amount),
    'line_items[0][price_data][product_data][name]': 'Frame 37 · Full set',
    'line_items[0][price_data][product_data][description]': 'PROBNAYA · Print PDFs, a gallery, a preview and a printing guide.',
    'metadata[protocol]': PROTOCOL,
    'metadata[attempt_id]': attemptId,
    'metadata[amount]': String(amount),
  });
  // Reusing an attempt with a different amount must conflict at Stripe.
  return stripe(config, '', form, 'frame37-set:' + attemptId);
}

function modeOf(id) {
  return id.startsWith('cs_live_');
}

function matches(session, config, { amount, attemptId }) {
  return session?.object === 'checkout.session' && typeof session.id === 'string' && SESSION.test(session.id) &&
    modeOf(session.id) === config.livemode && session.livemode === config.livemode &&
    session.mode === 'payment' && session.currency === 'eur' && session.amount_total === amount &&
    session.client_reference_id === attemptId && session.metadata?.protocol === PROTOCOL &&
    session.metadata.attempt_id === attemptId && session.metadata.amount === String(amount);
}

function validCheckoutUrl({ url, id }) {
  if (typeof url !== 'string') return false;
  const target = url.split('#', 1)[0];
  return ['c', 'g'].some(route => target === 'https://checkout.stripe.com/' + route + '/pay/' + id);
}

async function stripe(config, path, body, idempotencyKey) {
  const headers = { Authorization: 'Bearer ' + config.secret, 'Stripe-Version': STRIPE_API_VERSION };
  if (body) {
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
    headers['Idempotency-Key'] = idempotencyKey;
  }
  const response = await fetch(SESSIONS + path, {
    method: body ? 'POST' : 'GET', headers, body, redirect: 'error', signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error('Stripe unavailable');
  return response.json();
}
