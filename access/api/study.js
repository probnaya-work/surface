import { AccessError } from '../lib/errors.js';
import { clientNetwork, cookie, logOutcome, parseCookies, readJSON, requireExactOrigin, sendError, sendJSON } from '../lib/http.js';
import { getRuntime } from '../lib/runtime.js';
import { requireHost } from './access.js';

// A dedicated, narrow exception to the Access origin boundary. Study's scoped
// synchronizer token is deliberately unusable at /api/access.
export function createStudyHandler({ runtime = getRuntime, logger = console } = {}) {
  return async function studyHandler(req, res) {
    let cors = { Vary: 'Origin' };
    try {
      const { config, service } = await runtime();
      requireHost(req, config);
      if (!config.publicOrigin) throw new AccessError(403, 'invalid_origin', 'REQUEST NOT AUTHORIZED');
      requireExactOrigin(req, config.publicOrigin);
      const site = req.headers?.['sec-fetch-site'];
      if (site !== undefined && site !== 'same-site') throw new AccessError(403, 'cross_site_request', 'REQUEST NOT AUTHORIZED');
      cors = { ...cors, 'Access-Control-Allow-Origin': config.publicOrigin, 'Access-Control-Allow-Credentials': 'true' };

      if (req.method === 'OPTIONS') {
        const method = req.headers?.['access-control-request-method'];
        const headers = String(req.headers?.['access-control-request-headers'] || '').toLowerCase().split(',').map((header) => header.trim());
        if (method !== 'POST' || headers.some((header) => !['content-type', 'x-probnaya-study-csrf'].includes(header))) {
          throw new AccessError(403, 'invalid_preflight', 'REQUEST NOT AUTHORIZED');
        }
        return sendJSON(res, 200, { ok: true }, { ...cors,
          'Access-Control-Allow-Methods': 'GET, POST',
          'Access-Control-Allow-Headers': 'Content-Type, X-PROBNAYA-STUDY-CSRF',
          Vary: 'Origin, Access-Control-Request-Method, Access-Control-Request-Headers',
        });
      }

      const sessionToken = parseCookies(req.headers?.cookie)[config.cookies.session];
      if (req.method === 'GET') {
        const query = new URL(req.url || '/api/study', config.origin).searchParams;
        if ([...query.keys()].some((key) => key !== 'session') || query.getAll('session').length > 1) {
          throw new AccessError(400, 'invalid_request', 'REQUEST COULD NOT BE PROCESSED');
        }
        const result = await service.studyRead(sessionToken, query.get('session'));
        if (result.rotated) res.setHeader('Set-Cookie', [cookie(config.cookies.session, result.token, { production: config.production })]);
        return sendJSON(res, 200, { ok: true, study: result.study }, cors);
      }
      if (req.method === 'POST') {
        const payload = await readJSON(req);
        await service.studyWrite({ sessionToken, csrf: req.headers?.['x-probnaya-study-csrf'], payload, network: clientNetwork(req, config) });
        return sendJSON(res, 200, { ok: true }, cors);
      }
      res.setHeader('Allow', 'GET, POST, OPTIONS');
      throw new AccessError(405, 'method_not_allowed', 'METHOD NOT ALLOWED');
    } catch (error) {
      if (!(req.method === 'GET' && error instanceof AccessError && error.status === 401)) {
        logOutcome(logger, { method: req.method, action: 'study', error });
      }
      return sendError(res, error, cors);
    }
  };
}

export default createStudyHandler();
