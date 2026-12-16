import { Router } from "express";
import bcrypt from "bcryptjs";
import { randomInt, createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { authenticate, revokeAllSessions, clearCookies } from "../lib/auth.js";
import { query, transaction } from "../lib/db.js";
import { asyncRoute, httpError, parse } from "../lib/http.js";
import { name, email, password, themePreference } from "../lib/validation.js";
import { sendRecoveryEmail } from "../lib/email.js";
import { deleteAccount } from "../lib/account-deletion.js";

const router = Router();
router.use(authenticate);
const codeHash = (userId, code) =>
  createHmac("sha256", process.env.RESET_CODE_SECRET)
    .update(`change:${userId}:${code}`)
    .digest("hex");
const emailReady = () =>
  Boolean(
    process.env.RESET_CODE_SECRET?.length >= 32 &&
    ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM"].every(
      (k) => process.env[k],
    ),
  );

router.get(
  "/me",
  asyncRoute(async (req, res) => {
    const { rows } = await query(
      "SELECT id,name,email,theme,created_at FROM users WHERE id=$1",
      [req.userId],
    );
    res.json({ data: rows[0] });
  }),
);
router.patch(
  "/me",
  asyncRoute(async (req, res) => {
    const v = parse(z.object({ name }).strict(), req.body);
    const { rows } = await query(
      "UPDATE users SET name=$1 WHERE id=$2 RETURNING id,name,email,theme,created_at",
      [v.name, req.userId],
    );
    res.json({ data: rows[0] });
  }),
);

// A preferência pertence exclusivamente à conta autenticada.
router.patch(
  "/me/appearance",
  asyncRoute(async (req, res) => {
    const { theme } = parse(
      z.object({ theme: themePreference }).strict(),
      req.body,
    );
    const { rows } = await query(
      "UPDATE users SET theme=$1 WHERE id=$2 RETURNING theme",
      [theme, req.userId],
    );
    if (!rows.length)
      throw httpError(401, "UNAUTHENTICATED", "Sessão inválida.");
    res.set("Cache-Control", "no-store").json({ data: rows[0] });
  }),
);

// Exclusão definitiva. A identidade vem da sessão, nunca do corpo da requisição.
// O bloqueio de tentativas é persistente e serializado pelo bloqueio da linha.
router.delete(
  "/me",
  asyncRoute(async (req, res) => {
    res.set("Cache-Control", "no-store");
    const { current_password } = parse(
      z.object({ current_password: password }).strict(),
      req.body,
    );
    const result = await deleteAccount(
      { transaction, comparePassword: bcrypt.compare },
      req.userId,
      req.sessionId,
      current_password,
    );
    // Erros de senha são emitidos após COMMIT, preservando a contagem de tentativas.
    if (result === "expired")
      throw httpError(401, "UNAUTHENTICATED", "Sessão inválida.");
    if (result === "locked")
      throw httpError(
        429,
        "DELETE_LOCKED",
        "Muitas tentativas. Aguarde 10 minutos antes de tentar novamente.",
      );
    if (result === "incorrect")
      throw httpError(403, "INVALID_PASSWORD", "Senha atual incorreta.");
    clearCookies(res);
    res.status(204).end();
  }),
);

// Orientações são privadas da conta autenticada; não aceitamos user_id do cliente.
const guidanceKeys = z.enum([
  "notes",
  "diary",
  "planner",
  "favorite",
  "pin",
  "focus",
  "quick_wins",
  "chart",
  "silence",
]);
const guidanceDefault = { enabled: true, completed: [] };
router.get(
  "/me/guidance",
  asyncRoute(async (req, res) => {
    const { rows } = await query(
      "SELECT enabled,completed FROM user_guidance WHERE user_id=$1",
      [req.userId],
    );
    res
      .set("Cache-Control", "no-store")
      .json({ data: rows[0] || guidanceDefault });
  }),
);
router.patch(
  "/me/guidance",
  asyncRoute(async (req, res) => {
    const { enabled } = parse(
      z.object({ enabled: z.boolean() }).strict(),
      req.body,
    );
    const { rows } = await query(
      `INSERT INTO user_guidance(user_id,enabled) VALUES($1,$2)
    ON CONFLICT(user_id) DO UPDATE SET enabled=EXCLUDED.enabled RETURNING enabled,completed`,
      [req.userId, enabled],
    );
    res.set("Cache-Control", "no-store").json({ data: rows[0] });
  }),
);
router.post(
  "/me/guidance/complete",
  asyncRoute(async (req, res) => {
    const { key } = parse(z.object({ key: guidanceKeys }).strict(), req.body);
    await query("SELECT mark_nook_guidance($1,$2::text[])", [
      req.userId,
      [key],
    ]);
    const { rows } = await query(
      "SELECT enabled,completed FROM user_guidance WHERE user_id=$1",
      [req.userId],
    );
    res.set("Cache-Control", "no-store").json({ data: rows[0] });
  }),
);
router.post(
  "/me/guidance/reset",
  asyncRoute(async (req, res) => {
    parse(z.object({}).strict(), req.body);
    const { rows } = await query(
      `INSERT INTO user_guidance(user_id,enabled,completed) VALUES($1,true,ARRAY[]::text[])
    ON CONFLICT(user_id) DO UPDATE SET enabled=true,completed=ARRAY[]::text[] RETURNING enabled,completed`,
      [req.userId],
    );
    res.set("Cache-Control", "no-store").json({ data: rows[0] });
  }),
);

// Etapa 1: usuário autenticado comprova e-mail e senha atual e recebe o código.
router.post(
  "/me/password-code",
  asyncRoute(async (req, res) => {
    const v = parse(
      z.object({ email, current_password: z.string().min(1) }).strict(),
      req.body,
    );
    if (!emailReady())
      throw httpError(
        503,
        "EMAIL_NOT_CONFIGURED",
        "Envio de e-mail ainda não configurado.",
      );
    const { rows } = await query(
      "SELECT email,password_hash FROM users WHERE id=$1",
      [req.userId],
    );
    const u = rows[0];
    if (!u) throw httpError(401, "UNAUTHENTICATED", "Sessão inválida.");
    const validPassword = await bcrypt.compare(
      v.current_password,
      u.password_hash,
    );
    if (u.email.toLowerCase() !== v.email.toLowerCase() || !validPassword)
      throw httpError(
        401,
        "INVALID_CREDENTIALS",
        "E-mail ou senha atual incorretos.",
      );
    const { rows: recent } = await query(
      "SELECT created_at FROM password_reset_codes WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1",
      [req.userId],
    );
    if (
      recent.length &&
      Date.now() - new Date(recent[0].created_at).getTime() < 60_000
    )
      throw httpError(
        429,
        "CODE_COOLDOWN",
        "Aguarde 60 segundos antes de solicitar outro código.",
      );
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    await transaction(async (client) => {
      await client.query(
        "UPDATE password_reset_codes SET consumed_at=NOW() WHERE user_id=$1 AND consumed_at IS NULL",
        [req.userId],
      );
      await client.query(
        "INSERT INTO password_reset_codes(user_id,code_hash,expires_at) VALUES($1,$2,NOW()+INTERVAL '10 minutes')",
        [req.userId, codeHash(req.userId, code)],
      );
    });
    await sendRecoveryEmail(u.email, code);
    res.json({
      data: {
        message:
          "Código enviado ao e-mail da sua conta. Ele expira em 10 minutos.",
      },
    });
  }),
);

// Etapa 2: código válido + nova senha. Invalidar todas as sessões após a alteração.
router.post(
  "/me/password-confirm",
  asyncRoute(async (req, res) => {
    const v = parse(
      z
        .object({ code: z.string().regex(/^\d{6}$/), new_password: password })
        .strict(),
      req.body,
    );
    if (
      !process.env.RESET_CODE_SECRET ||
      process.env.RESET_CODE_SECRET.length < 32
    )
      throw httpError(
        503,
        "EMAIL_NOT_CONFIGURED",
        "Verificação por e-mail não configurada.",
      );
    const hash = await bcrypt.hash(v.new_password, 12);
    const outcome = await transaction(async (client) => {
      const { rows } = await client.query(
        "SELECT id,code_hash,attempts FROM password_reset_codes WHERE user_id=$1 AND consumed_at IS NULL AND expires_at>NOW() ORDER BY created_at DESC LIMIT 1 FOR UPDATE",
        [req.userId],
      );
      const entry = rows[0];
      if (!entry || entry.attempts >= 5) return { invalid: true };
      const matching = timingSafeEqual(
        Buffer.from(entry.code_hash, "hex"),
        Buffer.from(codeHash(req.userId, v.code), "hex"),
      );
      if (!matching) {
        await client.query(
          "UPDATE password_reset_codes SET attempts=attempts+1 WHERE id=$1",
          [entry.id],
        );
        return { invalid: true };
      }
      await client.query(
        "UPDATE users SET password_hash=$1,failed_login_attempts=0,locked_until=NULL WHERE id=$2",
        [hash, req.userId],
      );
      await client.query(
        "UPDATE password_reset_codes SET consumed_at=NOW() WHERE user_id=$1 AND consumed_at IS NULL",
        [req.userId],
      );
      await revokeAllSessions(req.userId, client);
      return { invalid: false };
    });
    if (outcome.invalid)
      throw httpError(
        400,
        "INVALID_CODE",
        "Código inválido, expirado ou limite de tentativas atingido.",
      );
    clearCookies(res);
    res.json({ data: { message: "Senha alterada. Faça login novamente." } });
  }),
);

export default router;
