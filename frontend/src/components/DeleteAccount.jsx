import { useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../App";

export default function DeleteAccount() {
  const { setUser, isOffline } = useAuth();
  const dialog = useRef(null),
    submitting = useRef(false),
    opener = useRef(null);
  const [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  function reset() {
    setPassword("");
    setError("");
  }
  function close() {
    if (!submitting.current) {
      dialog.current?.close();
      reset();
    }
  }
  async function removeAccount(event) {
    event.preventDefault();
    if (submitting.current || isOffline) return;
    setError("");
    if (password.length < 6 || new TextEncoder().encode(password).length > 72) {
      setError("Verifique a senha atual.");
      return;
    }
    submitting.current = true;
    setBusy(true);
    try {
      await api("/users/me", {
        method: "DELETE",
        body: { current_password: password },
      });
      setPassword("");
      dialog.current?.close();
      setUser(null);
    } catch (error) {
      setPassword("");
      setError(
        error.status === 401
          ? "Sua sessão expirou. Entre novamente antes de excluir a conta."
          : error.message,
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  return (
    <section
      className="panel settings-form account-danger"
      aria-labelledby="account-danger-title"
    >
      {/* <h2 id="account-danger-title">Zona de risco</h2> */}
      <h3>Excluir conta</h3>
      <p className="muted">
        Exclua permanentemente sua conta e seus registros ativos. Esta ação não
        pode ser desfeita pela aplicação.
      </p>
      <button
        ref={opener}
        type="button"
        className="danger-outline"
        disabled={isOffline}
        onClick={() => {
          reset();
          dialog.current?.showModal();
        }}
      >
        <Trash2 size={17} aria-hidden="true" /> Excluir minha conta
      </button>
      <dialog
        ref={dialog}
        className="account-delete-dialog"
        aria-labelledby="account-delete-title"
        aria-describedby="account-delete-description"
        onCancel={(event) => {
          if (submitting.current) event.preventDefault();
          else reset();
        }}
        onClose={() => {
          reset();
          opener.current?.focus();
        }}
      >
        <form
          className="settings-form"
          onSubmit={removeAccount}
          aria-busy={busy}
        >
          <h2 id="account-delete-title">Excluir sua conta?</h2>
          <p id="account-delete-description">
            Suas notas, diário, categorias, atividades, preferências e sessões
            serão removidos do banco ativo. Cópias de segurança podem manter
            registros até o fim da retenção aplicável.
          </p>
          <label>
            Confirme sua senha atual
            <input
              type="password"
              autoComplete="current-password"
              required
              autoFocus
              maxLength={72}
              value={password}
              disabled={busy}
              onChange={(event) => {
                setPassword(event.target.value);
                setError("");
              }}
            />
          </label>
          {error && (
            <p className="notice error" role="alert">
              {error}
            </p>
          )}
          <div className="account-delete-actions">
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={close}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="danger-confirm"
              disabled={busy || isOffline || !password}
            >
              {busy ? "Excluindo…" : "Excluir definitivamente"}
            </button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
