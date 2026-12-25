import { badRequest } from './errors.js';
import { boundedString, exactObject } from './validation.js';
import { findSession } from './study-curricula.js';

// All writes are holder-relative. No owner, research record or publication
// fields are accepted from the client.
export function studySession(value, catalogue) {
  const session = typeof value === 'string' && findSession(value, catalogue);
  if (!session) throw badRequest();
  return session;
}

function text(value, max, min = 0) {
  if (typeof value !== 'string' || value.includes('\0')) throw badRequest();
  return boundedString(value.trim(), { min, max });
}

export function studyChange(payload, catalogue) {
  exactObject(payload, ['action', 'sessionId', 'status', 'position', 'id', 'materialId', 'locator', 'body'], ['action', 'sessionId']);
  const session = studySession(payload.sessionId, catalogue);
  if (payload.action === 'progress') {
    exactObject(payload, ['action', 'sessionId', 'status', 'position']);
    if (!['in_progress', 'complete'].includes(payload.status)) throw badRequest();
    return { action: 'progress', sessionId: session.id, status: payload.status, position: text(payload.position, 500) };
  }
  if (payload.action === 'annotation') {
    exactObject(payload, ['action', 'sessionId', 'id', 'materialId', 'locator', 'body']);
    if (!session.materials.some((material) => material.id === payload.materialId)) throw badRequest();
    const id = boundedString(payload.id, { max: 36, pattern: /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/ });
    return { action: 'annotation', sessionId: session.id, id, materialId: payload.materialId, locator: text(payload.locator, 500), body: text(payload.body, 4000, 1) };
  }
  throw badRequest();
}
