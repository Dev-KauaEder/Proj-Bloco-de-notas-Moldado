import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../lib/auth.js';
import { query } from '../lib/db.js';
import { asyncRoute, httpError, idParam, parse } from '../lib/http.js';
import { title, content, date, pageFilter, pageResponse, safePatch } from '../lib/validation.js';
const router = Router(); router.use(authenticate);
const mood = z.enum(['Muito bom', 'Bom', 'Normal', 'Difícil', 'Muito difícil']).nullable();
const fields = { title, content, entry_date: date, mood };
const create = z.object({ title, content, entry_date: date, mood: mood.optional() }).strict();
const patch = safePatch(Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v.optional()])));
const select = 'id,title,content,entry_date::text AS entry_date,mood,created_at,updated_at';
router.get('/', asyncRoute(async (req, res) => {
  const p = parse(pageFilter.extend({ search: z.string().max(200).optional(), month: z.coerce.number().int().min(1).max(12).optional(), year: z.coerce.number().int().min(1900).max(2200).optional() }), req.query);
  if ((p.month === undefined) !== (p.year === undefined)) throw httpError(422, 'INVALID_DATE_FILTER', 'Informe mês e ano juntos.');
  const cond = ['user_id=$1'], args = [req.userId];
  if (p.search) { args.push(`%${p.search}%`); cond.push(`(title ILIKE $${args.length} OR content ILIKE $${args.length})`); }
  if (p.month) { args.push(p.year, p.month); cond.push(`EXTRACT(YEAR FROM entry_date)=$${args.length - 1} AND EXTRACT(MONTH FROM entry_date)=$${args.length}`); }
  const where = cond.join(' AND ');
  const total = (await query(`SELECT COUNT(*)::int AS total FROM diary_entries WHERE ${where}`, args)).rows[0].total;
  const { rows } = await query(`SELECT ${select} FROM diary_entries WHERE ${where} ORDER BY entry_date DESC,id DESC LIMIT $${args.length + 1} OFFSET $${args.length + 2}`, [...args, p.limit, (p.page - 1) * p.limit]);
  res.json(pageResponse(rows, total, p.page, p.limit));
}));
router.get('/:id', asyncRoute(async (req, res) => { const { rows } = await query(`SELECT ${select} FROM diary_entries WHERE id=$1 AND user_id=$2`, [idParam(req), req.userId]); if (!rows.length) throw httpError(404, 'NOT_FOUND', 'Registro não encontrado.'); res.json({ data: rows[0] }); }));
router.post('/', asyncRoute(async (req, res) => { const v = parse(create, req.body); const { rows } = await query(`INSERT INTO diary_entries(user_id,title,content,entry_date,mood) VALUES($1,$2,$3,$4,$5) RETURNING ${select}`, [req.userId, v.title, v.content, v.entry_date, v.mood ?? null]); res.status(201).json({ data: rows[0] }); }));
router.patch('/:id', asyncRoute(async (req, res) => { const v = parse(patch, req.body); const keys = Object.keys(v), sets = keys.map((k, i) => `${k}=$${i + 1}`).join(','); const { rows } = await query(`UPDATE diary_entries SET ${sets} WHERE id=$${keys.length + 1} AND user_id=$${keys.length + 2} RETURNING ${select}`, [...keys.map(k => v[k]), idParam(req), req.userId]); if (!rows.length) throw httpError(404, 'NOT_FOUND', 'Registro não encontrado.'); res.json({ data: rows[0] }); }));
router.delete('/:id', asyncRoute(async (req, res) => { const r = await query('DELETE FROM diary_entries WHERE id=$1 AND user_id=$2', [idParam(req), req.userId]); if (!r.rowCount) throw httpError(404, 'NOT_FOUND', 'Registro não encontrado.'); res.status(204).end(); }));
export default router;
