import { Router } from 'express';
import { authenticate } from '../lib/auth.js';
import { query } from '../lib/db.js';
import { asyncRoute } from '../lib/http.js';
const router = Router(); router.use(authenticate);
router.get('/', asyncRoute(async (req, res) => {
  const u = req.userId;
  const [user, notes, favorites, categories, diary, planner, priority, recentNotes, recentDiary] = await Promise.all([
    query('SELECT name FROM users WHERE id=$1', [u]),
    query('SELECT COUNT(*)::int AS n FROM notes WHERE user_id=$1', [u]),
    query('SELECT COUNT(*)::int AS n FROM notes WHERE user_id=$1 AND is_favorite', [u]),
    query('SELECT COUNT(*)::int AS n FROM categories WHERE user_id=$1', [u]),
    query('SELECT COUNT(*)::int AS n FROM diary_entries WHERE user_id=$1', [u]),
    query("SELECT COUNT(*)::int AS total, COUNT(*) FILTER(WHERE is_done)::int AS completed FROM planner_items WHERE user_id=$1 AND week_start_date=DATE_TRUNC('week',NOW() AT TIME ZONE 'America/Maceio')::date", [u]),
    query("SELECT id,title,day_of_week,urgency,effort FROM planner_items WHERE user_id=$1 AND NOT is_done AND week_start_date=DATE_TRUNC('week',NOW() AT TIME ZONE 'America/Maceio')::date ORDER BY CASE urgency WHEN 'Alta' THEN 1 WHEN 'Média' THEN 2 ELSE 3 END,created_at LIMIT 5", [u]),
    query('SELECT id,title,updated_at FROM notes WHERE user_id=$1 ORDER BY updated_at DESC LIMIT 5', [u]),
    query('SELECT id,title,entry_date::text AS entry_date FROM diary_entries WHERE user_id=$1 ORDER BY entry_date DESC LIMIT 5', [u])
  ]);
  const p = planner.rows[0];
  const week = (await query("SELECT DATE_TRUNC('week',NOW() AT TIME ZONE 'America/Maceio')::date::text AS week")).rows[0].week;
  res.json({ data: { user: user.rows[0], counts: { notes: notes.rows[0].n, favorite_notes: favorites.rows[0].n, categories: categories.rows[0].n, diary_entries: diary.rows[0].n }, planner: { week_start_date: week, total: p.total, completed: p.completed, pending: p.total - p.completed }, priority_plans: priority.rows, recent_notes: recentNotes.rows, recent_diary_entries: recentDiary.rows } });
}));
export default router;
