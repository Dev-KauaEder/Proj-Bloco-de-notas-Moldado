import { useState } from "react";
import { Save, LockKeyhole } from "lucide-react";
import { api } from "../api";
import { PageHeading, Notice } from "../components/Common";
import { useAuth } from "../App";
import GuidanceSettings from "../components/GuidanceSettings";
import { AppearanceSettings } from "../components/AppearanceSettings";
import DeleteAccount from "../components/DeleteAccount";

export default function Profile() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user.name);
  const [opened, setOpened] = useState(false);
  const [step, setStep] = useState("identity");
  const [userEmail, setEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const clearMessages = () => {
    setError("");
    setSuccess("");
  };

  async function changeName(e) {
    e.preventDefault();
    setBusy(true);
    clearMessages();
    try {
      const r = await api("/users/me", { method: "PATCH", body: { name } });
      setUser((current) => (current ? { ...current, ...r.data } : null));
      setSuccess("Nome atualizado.");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function requestCode(e) {
    e.preventDefault();
    setBusy(true);
    clearMessages();
    try {
      const r = await api("/users/me/password-code", {
        method: "POST",
        body: { email: userEmail, current_password: currentPassword },
      });
      setCurrentPassword("");
      setStep("code");
      setSuccess(r.data.message);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function confirmChange(e) {
    e.preventDefault();
    clearMessages();
    if (newPassword !== confirmPassword) {
      setError("As senhas não coincidem.");
      return;
    }
    setBusy(true);
    try {
      await api("/users/me/password-confirm", {
        method: "POST",
        body: { code, new_password: newPassword },
      });
      setCode("");
      setNewPassword("");
      setConfirmPassword("");
      setUser(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  function closeFlow() {
    setOpened(false);
    setStep("identity");
    setEmail("");
    setCurrentPassword("");
    setCode("");
    setNewPassword("");
    setConfirmPassword("");
    clearMessages();
  }

  return (
    <>
      <PageHeading
        eyebrow="CONFIGURAÇÕES"
        title="Configurações"
        description="Personalize seu espaço e gerencie sua conta."
      />
      <Notice error={error} success={success} />
      <div className="two-col">
        <form className="panel settings-form" onSubmit={changeName}>
          <h2>Dados da conta</h2>
          <label>
            Nome
            <input
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            E-mail
            <input disabled value={user.email} />
          </label>
          <button disabled={busy} className="primary">
            <Save size={16} /> Salvar nome
          </button>
        </form>
        <section className="panel settings-form">
          <h2>Segurança</h2>
          <p className="muted">
            A alteração de senha exige sua senha atual e um código enviado ao
            e-mail cadastrado.
          </p>
          {!opened ? (
            <button
              type="button"
              className="primary"
              onClick={() => {
                clearMessages();
                setOpened(true);
              }}
            >
              <LockKeyhole size={16} /> Mudar a senha
            </button>
          ) : step === "identity" ? (
            <form className="settings-form" onSubmit={requestCode}>
              <label>
                E-mail atual
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={userEmail}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <label>
                Senha atual
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </label>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button type="submit" disabled={busy} className="primary">
                  {busy ? "Enviando..." : "Enviar código por e-mail"}
                </button>
                <button type="button" className="secondary" onClick={closeFlow}>
                  Cancelar
                </button>
              </div>
            </form>
          ) : (
            <form className="settings-form" onSubmit={confirmChange}>
              <p className="muted">
                Confira o e-mail {userEmail}. O código tem 6 dígitos e expira em
                10 minutos.
              </p>
              <label>
                Código recebido
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </label>
              <label>
                Nova senha
                <input
                  type="password"
                  minLength={6}
                  required
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </label>
              <label>
                Confirmar nova senha
                <input
                  type="password"
                  minLength={6}
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </label>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button type="submit" disabled={busy} className="primary">
                  {busy ? "Alterando..." : "Confirmar nova senha"}
                </button>
                <button type="button" className="secondary" onClick={closeFlow}>
                  Cancelar
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
      <AppearanceSettings />
      <GuidanceSettings />
      <DeleteAccount />
    </>
  );
}
