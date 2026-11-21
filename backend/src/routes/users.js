import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { authenticate, revokeAllSessions, clearCookies } from '../lib/auth.js';
import { query, transaction } from '../lib/db.js';
import { asyncRoute, httpError, parse } from '../lib/http.js';
import { name, password } from '../lib/validation.js';
const router=Router();router.use(authenticate);
router.get('/me',asyncRoute(async(req,res)=>{const {rows}=await query('SELECT id,name,email,created_at FROM users WHERE id=$1',[req.userId]);res.json({data:rows[0]});}));
router.patch('/me',asyncRoute(async(req,res)=>{const v=parse(z.object({name}).strict(),req.body);const {rows}=await query('UPDATE users SET name=$1 WHERE id=$2 RETURNING id,name,email,created_at',[v.name,req.userId]);res.json({data:rows[0]});}));
router.patch('/me/password',asyncRoute(async(req,res)=>{
  const v=parse(z.object({current_password:z.string().min(1),new_password:password}).strict(),req.body);
  const {rows}=await query('SELECT password_hash FROM users WHERE id=$1',[req.userId]);
  if(!await bcrypt.compare(v.current_password,rows[0].password_hash)) throw httpError(401,'INVALID_PASSWORD','Senha atual incorreta.');
  const hashed=await bcrypt.hash(v.new_password,12);
  await transaction(async client=>{await client.query('UPDATE users SET password_hash=$1 WHERE id=$2',[hashed,req.userId]);await revokeAllSessions(req.userId,client);});
  clearCookies(res);res.status(204).end();
}));
export default router;
