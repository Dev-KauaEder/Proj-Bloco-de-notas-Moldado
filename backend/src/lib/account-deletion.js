// Lógica transacional isolada para facilitar testes sem banco real.
export async function deleteAccount(
  { transaction, comparePassword },
  userId,
  sessionId,
  currentPassword,
) {
  return transaction(async (client) => {
    const { rows } = await client.query(
      `SELECT password_hash,delete_failed_attempts,delete_locked_until,
      (delete_locked_until > NOW()) AS delete_blocked
      FROM users WHERE id=$1 FOR UPDATE`,
      [userId],
    );
    const account = rows[0];
    if (!account) return "expired";
    // Revalidar a sessão depois de obter o bloqueio da conta.
    const session = await client.query(
      `SELECT id FROM sessions WHERE id=$1 AND user_id=$2
      AND revoked_at IS NULL AND expires_at>NOW() FOR UPDATE`,
      [sessionId, userId],
    );
    if (!session.rows.length) return "expired";
    if (account.delete_blocked) return "locked";
    if (!(await comparePassword(currentPassword, account.password_hash))) {
      const attempts =
        (account.delete_locked_until ? 0 : account.delete_failed_attempts) + 1;
      await client.query(
        `UPDATE users SET delete_failed_attempts=$2,
        delete_locked_until=CASE WHEN $2 >= 5 THEN NOW()+INTERVAL '10 minutes' ELSE NULL END
        WHERE id=$1`,
        [userId, attempts],
      );
      return attempts >= 5 ? "locked" : "incorrect";
    }
    // As FKs ON DELETE CASCADE removem sessões, registros e preferências.
    // A autenticação consulta a sessão a cada requisição: tokens antigos perdem acesso.
    await client.query("DELETE FROM users WHERE id=$1", [userId]);
    return "deleted";
  });
}
