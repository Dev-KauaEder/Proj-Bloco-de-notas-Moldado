import { httpError } from '../lib/http.js';
const mutating = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
export function protectOrigin(req, res, next) {
  if (!mutating.has(req.method)) return next();
  const allowed = (process.env.APP_ORIGIN || 'http://localhost:5173').split(',').map(s => s.trim());
  const origin = req.get('origin');
  if (!origin || !allowed.includes(origin)) return next(httpError(403, 'BAD_ORIGIN', 'Origem da requisição não autorizada.'));
  next();
}
