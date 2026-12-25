'use strict';

const { audienceStore } = require('../lib/audience');
const MILESTONES = new Set(['visible_30s', 'visible_90s', 'depth_50', 'depth_90']);
const ARTICLE = /^\/(?:investigations\/[a-z0-9-]{1,100}|observations\/\d{3})$/;

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (req.headers.origin !== 'https://probnaya.work' || req.headers.host !== 'probnaya.work') {
    return res.status(403).json({ error: 'origin' });
  }
  const { path, milestone } = req.body || {};
  if (typeof path !== 'string' || !ARTICLE.test(path) || !MILESTONES.has(milestone)) {
    return res.status(400).json({ error: 'invalid_event' });
  }
  const store = audienceStore();
  if (!store) return res.status(503).json({ error: 'not_configured' });
  try {
    await store.record(path, milestone);
    return res.status(204).end();
  } catch {
    return res.status(502).json({ error: 'store_failed' });
  }
};
