import "dotenv/config";
import { randomBytes, createHash } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { query, transaction } from "./db.js";
import { httpError } from "./http.js";
const secret = new TextEncoder().encode(process.env.JWT_SECRET || "");
if (secret.length < 32)
  throw new Error("JWT_SECRET deve ter pelo menos 32 caracteres.");
const prod = process.env.NODE_ENV === "production";
const cookieBase = { httpOnly: true, secure: prod, sameSite: "lax" };
const ACCESS_MIN = 10;
const REFRESH_DAYS = 7;
const digest = (token) => createHash("sha256").update(token).digest("hex");
const freshToken = () => randomBytes(48).toString("base64url");
const issuer = process.env.JWT_ISSUER || "meu-espaco-pessoal";
const audience = process.env.JWT_AUDIENCE || "meu-espaco-pessoal-web";
async function signAccess(userId, sessionId) {
  return new SignJWT({ sid: sessionId })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(userId))
    .setIssuer(issuer)
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_MIN}m`)
    .sign(secret);
}
function writeCookies(res, access, refresh) {
  res.cookie("access_token", access, {
    ...cookieBase,
    path: "/",
    maxAge: ACCESS_MIN * 60 * 1000,
  });
  res.cookie("refresh_token", refresh, {
    ...cookieBase,
    path: "/api/auth",
    maxAge: REFRESH_DAYS * 86400000,
  });
}
export function clearCookies(res) {
  res.clearCookie("access_token", { ...cookieBase, path: "/" });
  res.clearCookie("refresh_token", { ...cookieBase, path: "/api/auth" });
}
export async function createSession(res, userId) {
  const refresh = freshToken();
  const result = await query(
    "INSERT INTO sessions(user_id,refresh_token_hash,expires_at) VALUES($1,$2,NOW() + INTERVAL '7 days') RETURNING id",
    [userId, digest(refresh)],
  );
  writeCookies(res, await signAccess(userId, result.rows[0].id), refresh);
}
export async function authenticate(req, res, next) {
  try {
    if (!req.cookies.access_token)
      throw httpError(401, "UNAUTHENTICATED", "Entre na sua conta.");
    const { payload } = await jwtVerify(req.cookies.access_token, secret, {
      issuer,
      audience,
    });
    const userId = Number(payload.sub),
      sid = Number(payload.sid);
    if (!Number.isSafeInteger(userId) || !Number.isSafeInteger(sid))
      throw new Error("Token inválido");
    const { rows } = await query(
      "SELECT s.id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=$1 AND s.user_id=$2 AND s.revoked_at IS NULL AND s.expires_at>NOW()",
      [sid, userId],
    );
    if (!rows.length)
      throw httpError(401, "UNAUTHENTICATED", "Sessão expirada.");
    req.userId = userId;
    req.sessionId = sid;
    next();
  } catch (e) {
    next(httpError(401, "UNAUTHENTICATED", "Sessão inválida ou expirada."));
  }
}
export async function rotateRefresh(res, raw) {
  if (!raw) throw httpError(401, "UNAUTHENTICATED", "Sessão expirada.");
  const newRefresh = freshToken(),
    oldHash = digest(raw);
  const s = await transaction(async (client) => {
    const result = await client.query(
      "UPDATE sessions SET refresh_token_hash=$1 WHERE refresh_token_hash=$2 AND revoked_at IS NULL AND expires_at>NOW() RETURNING id,user_id",
      [digest(newRefresh), oldHash],
    );
    return result.rows[0];
  });
  if (!s)
    throw httpError(401, "UNAUTHENTICATED", "Sessão expirada ou inválida.");
  writeCookies(res, await signAccess(s.user_id, s.id), newRefresh);
  return s.user_id;
}
export async function revokeSession(sessionId) {
  await query(
    "UPDATE sessions SET revoked_at=NOW() WHERE id=$1 AND revoked_at IS NULL",
    [sessionId],
  );
}
export async function revokeRefresh(raw) {
  if (raw)
    await query(
      "UPDATE sessions SET revoked_at=NOW() WHERE refresh_token_hash=$1 AND revoked_at IS NULL",
      [digest(raw)],
    );
}
export async function revokeAllSessions(userId, client = null) {
  await (client || { query }).query(
    "UPDATE sessions SET revoked_at=NOW() WHERE user_id=$1 AND revoked_at IS NULL",
    [userId],
  );
}
