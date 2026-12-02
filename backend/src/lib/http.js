import { ZodError } from 'zod';
export const asyncRoute = handler => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
export function httpError(status, code, message) { const e = new Error(message); e.status = status; e.code = code; return e; }
export function parse(schema, value) { return schema.parse(value); }
export function idParam(req) { const id = Number(req.params.id); if (!Number.isSafeInteger(id) || id < 1) throw httpError(400, 'INVALID_ID', 'Identificador inválido.'); return id; }
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof ZodError) return res.status(422).json({ error: { code: 'VALIDATION_ERROR', message: 'Verifique os dados enviados.', details: err.issues.map(x => ({ field: x.path.join('.'), message: x.message })) } });
  if (err.code === '23505') return res.status(409).json({ error: { code: 'CONFLICT', message: 'Já existe um registro com estes dados.' } });
  if (err.code === '23503' || err.code === '23514' || err.code === '22001') return res.status(422).json({ error: { code: 'INVALID_DATA', message: 'Os dados violam uma regra de validação.' } });
  const status = err.status || 500;
  if (status >= 500) console.error('Erro no servidor:', err);
  return res.status(status).json({ error: { code: err.status ? (err.code || 'REQUEST_ERROR') : 'SERVER_ERROR', message: status >= 500 ? 'Erro interno. Tente novamente.' : err.message } });
}
