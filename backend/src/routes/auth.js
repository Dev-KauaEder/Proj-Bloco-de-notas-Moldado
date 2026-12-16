import { Router } from "express";
import bcrypt from "bcryptjs";
import {
  randomInt,
  randomBytes,
  createHmac,
  timingSafeEqual,
} from "node:crypto";
import { z } from "zod";
import { query, transaction } from "../lib/db.js";
import { asyncRoute, httpError, parse } from "../lib/http.js";
import { name, email, password, themePreference } from "../lib/validation.js";
import {
  authenticate,
  createSession,
  rotateRefresh,
  revokeSession,
  revokeRefresh,
  revokeAllSessions,
  clearCookies,
} from "../lib/auth.js";
import { sendRecoveryEmail } from "../lib/email.js";
const router = Router();
const userColumns = "id,name,email,theme";
const defaults = [
  "Pessoal",
  "Estudos",
  "Trabalho",
  "Ideias",
  "Programação",
  "Outros",
];
const resetSecret = process.env.RESET_CODE_SECRET;
const grantHash = (userId, token) =>
  createHmac("sha256", resetSecret)
    .update(`grant:${userId}:${token}`)
    .digest("hex");
const codeHash = (userId, code) =>
  createHmac("sha256", resetSecret)
    .update(`recovery:${userId}:${code}`)
    .digest("hex");
router.post(
  "/register",
  asyncRoute(async (req, res) => {
    const v = parse(
      z
        .object({ name, email, password, theme: themePreference.optional() })
        .strict(),
      req.body,
    );
    const hash = await bcrypt.hash(v.password, 12);
    const user = await transaction(async (client) => {
      const result = await client.query(
        `INSERT INTO users(name,email,password_hash,theme) VALUES($1,$2,$3,$4) RETURNING ${userColumns}`,
        [v.name, v.email, hash, v.theme ?? null],
      );
      const u = result.rows[0];
      for (const category of defaults)
        await client.query(
          "INSERT INTO categories(user_id,name) VALUES($1,$2)",
          [u.id, category],
        );
      return u;
    });
    await createSession(res, user.id);
    res.status(201).json({ data: { user } });
  }),
);
router.post(
  "/login",
  asyncRoute(async (req, res) => {
    const v = parse(
      z
        .object({
          identifier: z.string().trim().min(1),
          password: z.string().min(1),
        })
        .strict(),
      req.body,
    );
    const { rows } = await query(
      "SELECT id,name,email,theme,password_hash,failed_login_attempts,locked_until FROM users WHERE LOWER(BTRIM(email))=LOWER($1) OR LOWER(BTRIM(name))=LOWER($1) LIMIT 1",
      [v.identifier],
    );
    const u = rows[0];
    if (!u) {
      await bcrypt.compare(
        v.password,
        "$2a$12$eIMyJwV5rHXCoKUj4oKLuOeDGil4KxoTH2RhE55YVqkTghGE50H.a",
      );
      throw httpError(
        401,
        "INVALID_CREDENTIALS",
        "Usuário ou senha incorretos.",
      );
    }
    if (u.locked_until && new Date(u.locked_until) > new Date())
      throw httpError(
        429,
        "ACCOUNT_LOCKED",
        "Conta temporariamente bloqueada. Tente novamente mais tarde.",
      );
    if (!(await bcrypt.compare(v.password, u.password_hash))) {
      await query(
        "UPDATE users SET failed_login_attempts=CASE WHEN locked_until IS NOT NULL AND locked_until <= NOW() THEN 1 ELSE failed_login_attempts+1 END, locked_until=CASE WHEN (CASE WHEN locked_until IS NOT NULL AND locked_until <= NOW() THEN 1 ELSE failed_login_attempts+1 END)>=7 THEN NOW()+INTERVAL '10 minutes' ELSE NULL END WHERE id=$1",
        [u.id],
      );
      throw httpError(
        401,
        "INVALID_CREDENTIALS",
        "Usuário ou senha incorretos.",
      );
    }
    await query(
      "UPDATE users SET failed_login_attempts=0,locked_until=NULL WHERE id=$1",
      [u.id],
    );
    await createSession(res, u.id);
    res.json({
      data: {
        user: { id: u.id, name: u.name, email: u.email, theme: u.theme },
      },
    });
  }),
);
router.post(
  "/refresh",
  asyncRoute(async (req, res) => {
    try {
      const userId = await rotateRefresh(res, req.cookies.refresh_token);
      const { rows } = await query(
        `SELECT ${userColumns} FROM users WHERE id=$1`,
        [userId],
      );
      res.json({ data: { user: rows[0] } });
    } catch (e) {
      clearCookies(res);
      throw e;
    }
  }),
);
router.post(
  "/logout",
  asyncRoute(async (req, res) => {
    await revokeRefresh(req.cookies.refresh_token);
    clearCookies(res);
    res.status(204).end();
  }),
);
router.get(
  "/me",
  authenticate,
  asyncRoute(async (req, res) => {
    const { rows } = await query(
      `SELECT ${userColumns} FROM users WHERE id=$1`,
      [req.userId],
    );
    if (!rows.length)
      throw httpError(401, "UNAUTHENTICATED", "Sessão inválida.");
    res.json({ data: { user: rows[0] } });
  }),
);
router.post(
  "/forgot-password",
  asyncRoute(async (req, res) => {
    const v = parse(z.object({ email }).strict(), req.body);
    if (!resetSecret || resetSecret.length < 32)
      throw httpError(
        503,
        "EMAIL_NOT_CONFIGURED",
        "Recuperação de senha ainda não configurada.",
      );
    if (
      ![
        "SMTP_HOST",
        "SMTP_PORT",
        "SMTP_USER",
        "SMTP_PASSWORD",
        "SMTP_FROM",
      ].every((key) => process.env[key])
    )
      throw httpError(
        503,
        "EMAIL_NOT_CONFIGURED",
        "Recuperação de senha ainda não configurada.",
      );
    const generic = {
      data: {
        message:
          "Se a conta estiver cadastrada, você receberá um código de recuperação.",
      },
    };
    const { rows } = await query(
      "SELECT id,email FROM users WHERE LOWER(BTRIM(email))=$1",
      [v.email],
    );
    if (!rows.length) return res.json(generic);
    const user = rows[0];
    const code = String(randomInt(0, 1000000)).padStart(6, "0");
    const issuedId = await transaction(async (client) => {
      await client.query("SELECT id FROM users WHERE id=$1 FOR UPDATE", [
        user.id,
      ]);
      const last = await client.query(
        "SELECT created_at FROM password_reset_codes WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1",
        [user.id],
      );
      if (
        last.rows.length &&
        Date.now() - new Date(last.rows[0].created_at).getTime() < 60000
      )
        return null;
      await client.query(
        "UPDATE password_reset_codes SET consumed_at=NOW() WHERE user_id=$1 AND consumed_at IS NULL",
        [user.id],
      );
      const result = await client.query(
        "INSERT INTO password_reset_codes(user_id,code_hash,expires_at) VALUES($1,$2,NOW()+INTERVAL '10 minutes') RETURNING id",
        [user.id, codeHash(user.id, code)],
      );
      return result.rows[0].id;
    });
    if (issuedId) {
      try {
        await sendRecoveryEmail(user.email, code);
      } catch (error) {
        await query(
          "UPDATE password_reset_codes SET consumed_at=NOW() WHERE id=$1 AND consumed_at IS NULL",
          [issuedId],
        );
        console.error(
          "Falha ao enviar código de recuperação por e-mail:",
          error.code || error.message,
        );
      }
    }
    res.json(generic);
  }),
);
const invalidCode = () =>
  httpError(400, "INVALID_CODE", "Código inválido ou expirado.");
const checkResetSecret = () => {
  if (!resetSecret || resetSecret.length < 32)
    throw httpError(
      503,
      "EMAIL_NOT_CONFIGURED",
      "Recuperação de senha ainda não configurada.",
    );
};
router.post(
  "/verify-reset-code",
  asyncRoute(async (req, res) => {
    res.set("Cache-Control", "no-store");
    const v = parse(
      z.object({ email, code: z.string().regex(/^\d{6}$/) }).strict(),
      req.body,
    );
    checkResetSecret();
    const token = randomBytes(32).toString("hex");
    const valid = await transaction(async (client) => {
      const { rows } = await client.query(
        "SELECT id FROM users WHERE LOWER(BTRIM(email))=$1 FOR UPDATE",
        [v.email],
      );
      if (!rows.length) return false;
      const userId = rows[0].id;
      const result = await client.query(
        "SELECT id,code_hash,attempts FROM password_reset_codes WHERE user_id=$1 AND consumed_at IS NULL AND expires_at>NOW() ORDER BY created_at DESC LIMIT 1 FOR UPDATE",
        [userId],
      );
      const entry = result.rows[0];
      if (!entry || entry.attempts >= 5) return false;
      if (
        !timingSafeEqual(
          Buffer.from(entry.code_hash, "hex"),
          Buffer.from(codeHash(userId, v.code), "hex"),
        )
      ) {
        await client.query(
          "UPDATE password_reset_codes SET attempts=attempts+1 WHERE id=$1",
          [entry.id],
        );
        return false;
      }
      await client.query(
        "UPDATE password_reset_codes SET code_hash=$1,attempts=5 WHERE id=$2",
        [grantHash(userId, token), entry.id],
      );
      return true;
    });
    if (!valid) throw invalidCode();
    res.json({ data: { reset_token: token } });
  }),
);
router.post(
  "/reset-password",
  asyncRoute(async (req, res) => {
    res.set("Cache-Control", "no-store");
    const v = parse(
      z
        .object({
          email,
          reset_token: z.string().regex(/^[a-f0-9]{64}$/),
          new_password: password,
        })
        .strict(),
      req.body,
    );
    checkResetSecret();
    const valid = await transaction(async (client) => {
      const { rows } = await client.query(
        "SELECT id FROM users WHERE LOWER(BTRIM(email))=$1 FOR UPDATE",
        [v.email],
      );
      if (!rows.length) return false;
      const userId = rows[0].id;
      const result = await client.query(
        "SELECT id,code_hash FROM password_reset_codes WHERE user_id=$1 AND consumed_at IS NULL AND expires_at>NOW() AND attempts=5 ORDER BY created_at DESC LIMIT 1 FOR UPDATE",
        [userId],
      );
      const entry = result.rows[0];
      if (
        !entry ||
        !timingSafeEqual(
          Buffer.from(entry.code_hash, "hex"),
          Buffer.from(grantHash(userId, v.reset_token), "hex"),
        )
      )
        return false;
      const hashed = await bcrypt.hash(v.new_password, 12);
      await client.query(
        "UPDATE users SET password_hash=$1,failed_login_attempts=0,locked_until=NULL WHERE id=$2",
        [hashed, userId],
      );
      await client.query(
        "UPDATE password_reset_codes SET consumed_at=NOW() WHERE user_id=$1 AND consumed_at IS NULL",
        [userId],
      );
      await revokeAllSessions(userId, client);
      return true;
    });
    if (!valid)
      throw httpError(
        400,
        "INVALID_RESET_TOKEN",
        "Autorização inválida ou expirada. Solicite outro código.",
      );
    clearCookies(res);
    res.json({ data: { message: "Senha alterada. Faça login novamente." } });
  }),
);
export default router;
