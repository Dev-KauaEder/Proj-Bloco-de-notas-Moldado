import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { randomInt, createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { query, transaction } from '../lib/db.js';
import { asyncRoute, httpError, parse } from '../lib/http.js';
import { name, email, password } from '../lib/validation.js';
import { authenticate, createSession, rotateRefresh, revokeSession, revokeRefresh, revokeAllSessions, clearCookies } from '../lib/auth.js';
import { sendRecoveryEmail } from '../lib/email.js';
const router=Router();
const userColumns='id,name,email';
const defaults=['Pessoal','Estudos','Trabalho','Ideias','Programação','Outros'];
const resetSecret=process.env.RESET_CODE_SECRET;
const codeHash=(userId,code)=>createHmac('sha256',resetSecret).update(`${userId}:${code}`).digest('hex');
router.post('/register',asyncRoute(async(req,res)=>{
  const v=parse(z.object({name,email,password}).strict(),req.body);
  const hash=await bcrypt.hash(v.password,12);
  const user=await transaction(async client=>{
    const result=await client.query(`INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3) RETURNING ${userColumns}`,[v.name,v.email,hash]);
    const u=result.rows[0];
    for(const category of defaults) await client.query('INSERT INTO categories(user_id,name) VALUES($1,$2)',[u.id,category]);
    return u;
  });
  await createSession(res,user.id);
  res.status(201).json({data:{user}});
}));
router.post('/login',asyncRoute(async(req,res)=>{
  const v=parse(z.object({identifier:z.string().trim().min(1),password:z.string().min(1)}).strict(),req.body);
  const {rows}=await query('SELECT id,name,email,password_hash,failed_login_attempts,locked_until FROM users WHERE LOWER(BTRIM(email))=LOWER($1) OR LOWER(BTRIM(name))=LOWER($1) LIMIT 1',[v.identifier]);
  const u=rows[0];
  if (!u) {await bcrypt.compare(v.password,'$2a$12$eIMyJwV5rHXCoKUj4oKLuOeDGil4KxoTH2RhE55YVqkTghGE50H.a');throw httpError(401,'INVALID_CREDENTIALS','Usuário ou senha incorretos.');}
  if (u.locked_until && new Date(u.locked_until)>new Date()) throw httpError(429,'ACCOUNT_LOCKED','Conta temporariamente bloqueada. Tente novamente mais tarde.');
  if (!await bcrypt.compare(v.password,u.password_hash)) {
    await query("UPDATE users SET failed_login_attempts=CASE WHEN locked_until IS NOT NULL AND locked_until <= NOW() THEN 1 ELSE failed_login_attempts+1 END, locked_until=CASE WHEN (CASE WHEN locked_until IS NOT NULL AND locked_until <= NOW() THEN 1 ELSE failed_login_attempts+1 END)>=7 THEN NOW()+INTERVAL '10 minutes' ELSE NULL END WHERE id=$1",[u.id]);
    throw httpError(401,'INVALID_CREDENTIALS','Usuário ou senha incorretos.');
  }
  await query('UPDATE users SET failed_login_attempts=0,locked_until=NULL WHERE id=$1',[u.id]);
  await createSession(res,u.id);
  res.json({data:{user:{id:u.id,name:u.name,email:u.email}}});
}));
router.post('/refresh',asyncRoute(async(req,res)=>{
  try {const userId=await rotateRefresh(res,req.cookies.refresh_token); const {rows}=await query(`SELECT ${userColumns} FROM users WHERE id=$1`,[userId]);res.json({data:{user:rows[0]}});}
  catch(e){clearCookies(res);throw e;}
}));
router.post('/logout',asyncRoute(async(req,res)=>{
  await revokeRefresh(req.cookies.refresh_token);
  clearCookies(res);
  res.status(204).end();
}));
router.get('/me',authenticate,asyncRoute(async(req,res)=>{
  const {rows}=await query(`SELECT ${userColumns} FROM users WHERE id=$1`,[req.userId]);
  if(!rows.length) throw httpError(401,'UNAUTHENTICATED','Sessão inválida.');
  res.json({data:{user:rows[0]}});
}));
router.post('/forgot-password',asyncRoute(async(req,res)=>{
  const v=parse(z.object({email}).strict(),req.body);
  if(!resetSecret || resetSecret.length<32) throw httpError(503,'EMAIL_NOT_CONFIGURED','Recuperação de senha ainda não configurada.');
  if(!process.env.SMTP_HOST || !process.env.SMTP_FROM) throw httpError(503,'EMAIL_NOT_CONFIGURED','Recuperação de senha ainda não configurada.');
  const generic={data:{message:'Se a conta estiver cadastrada, você receberá um código de recuperação.'}};
  const {rows}=await query('SELECT id,email FROM users WHERE LOWER(BTRIM(email))=$1',[v.email]);
  if(!rows.length) return res.json(generic);
  const user=rows[0];
  const last=await query('SELECT created_at FROM password_reset_codes WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1',[user.id]);
  if(last.rows.length && Date.now()-new Date(last.rows[0].created_at).getTime()<60000) return res.json(generic);
  const code=String(randomInt(0,1000000)).padStart(6,'0');
  await transaction(async client=>{
    await client.query('UPDATE password_reset_codes SET consumed_at=NOW() WHERE user_id=$1 AND consumed_at IS NULL',[user.id]);
    await client.query("INSERT INTO password_reset_codes(user_id,code_hash,expires_at) VALUES($1,$2,NOW()+INTERVAL '10 minutes')",[user.id,codeHash(user.id,code)]);
  });
  await sendRecoveryEmail(user.email,code);
  res.json(generic);
}));
router.post('/reset-password',asyncRoute(async(req,res)=>{
  const v=parse(z.object({email,code:z.string().regex(/^\d{6}$/),new_password:password}).strict(),req.body);
  const {rows}=await query('SELECT id FROM users WHERE LOWER(BTRIM(email))=$1',[v.email]);
  if(!rows.length) throw httpError(400,'INVALID_CODE','Código inválido ou expirado.');
  if(!resetSecret || resetSecret.length<32) throw httpError(503,'EMAIL_NOT_CONFIGURED','Recuperação de senha ainda não configurada.');
  const userId=rows[0].id;
  const hashed=await bcrypt.hash(v.new_password,12);
  await transaction(async client=>{
    const result=await client.query('SELECT id,code_hash,attempts FROM password_reset_codes WHERE user_id=$1 AND consumed_at IS NULL AND expires_at>NOW() ORDER BY created_at DESC LIMIT 1 FOR UPDATE',[userId]);
    const entry=result.rows[0];
    if(!entry || entry.attempts>=5) throw httpError(400,'INVALID_CODE','Código inválido ou expirado.');
    if(!timingSafeEqual(Buffer.from(entry.code_hash,'hex'),Buffer.from(codeHash(userId,v.code),'hex'))) {
      await client.query('UPDATE password_reset_codes SET attempts=attempts+1 WHERE id=$1',[entry.id]);
      // Persist attempt before returning error; never throw inside this transaction.
      return {invalid:true};
    }
    await client.query('UPDATE users SET password_hash=$1,failed_login_attempts=0,locked_until=NULL WHERE id=$2',[hashed,userId]);
    await client.query('UPDATE password_reset_codes SET consumed_at=NOW() WHERE user_id=$1 AND consumed_at IS NULL',[userId]);
    await revokeAllSessions(userId,client);
    return {invalid:false};
  }).then(result=>{if(result.invalid) throw httpError(400,'INVALID_CODE','Código inválido ou expirado.');});
  clearCookies(res);
  res.json({data:{message:'Senha alterada. Faça login novamente.'}});
}));
export default router;
