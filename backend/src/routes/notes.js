import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../lib/auth.js';
import { query } from '../lib/db.js';
import { asyncRoute, httpError, idParam, parse } from '../lib/http.js';
import { title, content, numericId, boolParam, pageFilter, pageResponse, safePatch } from '../lib/validation.js';
const router = Router(); router.use(authenticate);
const fields = { title, content, category_id: numericId.nullable(), is_favorite: z.boolean(), is_pinned: z.boolean() };
const create = z.object({ title, content, category_id: numericId.nullable().optional(), is_favorite: z.boolean().optional(), is_pinned: z.boolean().optional() }).strict();
const patch = safePatch(Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v.optional()])));
async function verifyCategory(userId, categoryId) { if (categoryId === null || categoryId === undefined) return; const r = await query('SELECT 1 FROM categories WHERE id=$1 AND user_id=$2', [categoryId, userId]); if (!r.rowCount) throw httpError(422, 'INVALID_CATEGORY', 'Categoria inválida.'); }
router.get('/', asyncRoute(async (req, res) => {
  const p = parse(pageFilter.extend({ search: z.string().max(200).optional(), category_id: z.coerce.number().int().positive().optional(), favorite: boolParam.optional(), pinned: boolParam.optional(), sort: z.enum(['created_at', 'updated_at']).default('updated_at'), order: z.enum(['asc', 'desc']).default('desc') }), req.query);
  const cond = ['user_id=$1'], args = [req.userId];
  if (p.search) { args.push(`%${p.search}%`); cond.push(`(title ILIKE $${args.length} OR content ILIKE $${args.length})`); }
  if (p.category_id) { args.push(p.category_id); cond.push(`category_id=$${args.length}`); }
  if (p.favorite !== undefined) { args.push(p.favorite); cond.push(`is_favorite=$${args.length}`); }
  if (p.pinned !== undefined) { args.push(p.pinned); cond.push(`is_pinned=$${args.length}`); }
  const where = cond.join(' AND ');
  const count = await query(`SELECT COUNT(*)::int AS total FROM notes WHERE ${where}`, args);
  const { rows } = await query(`SELECT id,title,content,category_id,is_favorite,is_pinned,created_at,updated_at FROM notes WHERE ${where} ORDER BY ${p.sort} ${p.order.toUpperCase()},id DESC LIMIT $${args.length + 1} OFFSET $${args.length + 2}`, [...args, p.limit, (p.page - 1) * p.limit]);
  res.json(pageResponse(rows, count.rows[0].total, p.page, p.limit));
}));
router.get('/:id', asyncRoute(async (req, res) => { const { rows } = await query('SELECT id,title,content,category_id,is_favorite,is_pinned,created_at,updated_at FROM notes WHERE id=$1 AND user_id=$2', [idParam(req), req.userId]); if (!rows.length) throw httpError(404, 'NOT_FOUND', 'Nota não encontrada.'); res.json({ data: rows[0] }); }));
router.post('/', asyncRoute(async (req, res) => {
  const v = parse(create, req.body); await verifyCategory(req.userId, v.category_id);
  const { rows } = await query('INSERT INTO notes(user_id,title,content,category_id,is_favorite,is_pinned) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,title,content,category_id,is_favorite,is_pinned,created_at,updated_at', [req.userId, v.title, v.content, v.category_id ?? null, v.is_favorite ?? false, v.is_pinned ?? false]); res.status(201).json({ data: rows[0] });
}));
router.patch('/:id', asyncRoute(async (req, res) => {
  const v = parse(patch, req.body); await verifyCategory(req.userId, v.category_id);
  const keys = Object.keys(v), values = keys.map(k => v[k]);
  const sets = keys.map((k, i) => `${k}=$${i + 1}`).join(',');
  const { rows } = await query(`UPDATE notes SET ${sets} WHERE id=$${keys.length + 1} AND user_id=$${keys.length + 2} RETURNING id,title,content,category_id,is_favorite,is_pinned,created_at,updated_at`, [...values, idParam(req), req.userId]);
  if (!rows.length) throw httpError(404, 'NOT_FOUND', 'Nota não encontrada.'); res.json({ data: rows[0] });
}));
router.delete('/:id', asyncRoute(async (req, res) => { const r = await query('DELETE FROM notes WHERE id=$1 AND user_id=$2', [idParam(req), req.userId]); if (!r.rowCount) throw httpError(404, 'NOT_FOUND', 'Nota não encontrada.'); res.status(204).end(); }));
export default router;
