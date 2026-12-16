import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  BookOpen,
  ArrowRight,
  Eye,
  EyeOff,
  Check,
  LoaderCircle,
} from "lucide-react";
import { api } from "../api";
import { useAuth } from "../App";
import "./Auth.css";

const bubbles = [
  [46, 41, 22, 2, -14, 0.44],
  [118, 33, 30, 6, 18, 0.48],
  [96, 39, 27, 14, -16, 0.44],
  [32, 12, 19, 9, 12, 0.38],
  [64, 22, 25, 18, -15, 0.36],
  [24, 7, 17, 4, 10, 0.34],
  [84, 62, 28, 11, 16, 0.42],
  [42, 86, 21, 5, -14, 0.4],
  [110, 76, 32, 16, -18, 0.45],
  [28, 92, 18, 13, 12, 0.36],
];
const empty = {
  name: "",
  email: "",
  identifier: "",
  password: "",
  confirm: "",
  code: "",
};
const validPassword = (value) =>
  value.length >= 6 && new TextEncoder().encode(value).length <= 72;

function PasswordField({ label, name, value, onChange, autoComplete }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="auth-field">
      <label htmlFor={name}>{label}</label>
      <div className="auth-password">
        <input
          id={name}
          name={name}
          type={visible ? "text" : "password"}
          value={value}
          onChange={onChange}
          required
          autoComplete={autoComplete}
        />
        <button
          type="button"
          aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  );
}

function Brand({ mobile = false }) {
  return (
    <div className={mobile ? "auth-brand auth-mobile" : "auth-brand"}>
      <span className="auth-brand-icon">
        <BookOpen size={18} aria-hidden="true" />
      </span>
      <span>
        <strong>Nook</strong>
      </span>
    </div>
  );
}

export default function Auth() {
  const { pathname } = useLocation(),
    navigate = useNavigate(),
    { setUser, theme, themePreference } = useAuth();
  return (
    <AuthForm
      key={pathname}
      mode={pathname.slice(1)}
      navigate={navigate}
      setUser={setUser}
      theme={theme}
      themePreference={themePreference}
    />
  );
}

function AuthForm({ mode, navigate, setUser, theme, themePreference }) {
  const recovery = mode === "forgot-password" || mode === "reset-password";
  const [form, setForm] = useState(empty),
    [step, setStep] = useState(0),
    [grant, setGrant] = useState(""),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(
      () => setCooldown((value) => Math.max(0, value - 1)),
      1000,
    );
    return () => clearTimeout(timer);
  }, [cooldown]);

  const change = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({
      ...current,
      [name]: name === "code" ? value.replace(/\D/g, "").slice(0, 6) : value,
    }));
    setError("");
  };
  const restart = () => {
    setStep(0);
    setGrant("");
    setForm((current) => ({ ...empty, email: current.email }));
    setError("");
    setMessage("");
  };

  async function requestCode() {
    const response = await api("/auth/forgot-password", {
      method: "POST",
      body: { email: form.email.trim() },
    });
    setMessage(response.data.message);
    setCooldown(60);
    setGrant("");
    setForm((current) => ({ ...current, code: "", password: "", confirm: "" }));
    setStep(1);
  }

  async function resend() {
    if (busy || cooldown) return;
    setBusy(true);
    setError("");
    try {
      await requestCode();
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setMessage("");
    setBusy(true);
    try {
      if (mode === "login") {
        const response = await api("/auth/login", {
          method: "POST",
          body: { identifier: form.identifier.trim(), password: form.password },
        });
        setUser(response.data.user);
        navigate("/", { replace: true });
      } else if (mode === "register") {
        if (!validPassword(form.password))
          throw new Error("Use no mínimo 6 caracteres e até 72 bytes UTF-8.");
        if (form.password !== form.confirm)
          throw new Error("As senhas não coincidem.");
        const response = await api("/auth/register", {
          method: "POST",
          body: {
            name: form.name.trim(),
            email: form.email.trim(),
            password: form.password,
            theme: themePreference,
          },
        });
        setUser(response.data.user);
        navigate("/", { replace: true });
      } else if (step === 0) {
        await requestCode();
      } else if (step === 1) {
        const response = await api("/auth/verify-reset-code", {
          method: "POST",
          body: { email: form.email.trim(), code: form.code },
        });
        if (!/^[a-f0-9]{64}$/.test(response?.data?.reset_token || ""))
          throw new Error("Resposta de verificação inválida.");
        setGrant(response.data.reset_token);
        setForm((current) => ({ ...current, code: "" }));
        setStep(2);
      } else if (step === 2) {
        if (!validPassword(form.password))
          throw new Error("Use no mínimo 6 caracteres e até 72 bytes UTF-8.");
        if (form.password !== form.confirm)
          throw new Error("As senhas não coincidem.");
        await api("/auth/reset-password", {
          method: "POST",
          body: {
            email: form.email.trim(),
            reset_token: grant,
            new_password: form.password,
          },
        });
        setGrant("");
        setForm(empty);
        setStep(3);
      }
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  const heading = recovery
    ? [
        "Recuperar acesso",
        "Verifique seu e-mail",
        "Crie uma nova senha",
        "Senha redefinida!",
      ][step]
    : mode === "register"
      ? "Crie seu espaço"
      : "Entre no seu espaço";
  const description = recovery
    ? [
        "Informe o e-mail cadastrado na sua conta.",
        "Digite os seis dígitos enviados ao seu e-mail.",
        "A autorização expira junto com o código original.",
        "Entre novamente com sua nova senha.",
      ][step]
    : mode === "register"
      ? "Preencha os dados para começar."
      : "";
  const action = recovery
    ? ["Enviar código", "Verificar código", "Redefinir senha"][step]
    : mode === "register"
      ? "Criar conta"
      : "Entrar";

  return (
    <div className="mep-auth" data-theme={theme}>
      <div className="auth-bubbles" aria-hidden="true">
        {bubbles.map(([size, left, duration, delay, drift, opacity], index) => (
          <span
            key={index}
            style={{
              width: size,
              height: size,
              left: `${left}%`,
              "--dur": `${duration}s`,
              "--delay": `-${delay}s`,
              "--drift": `${drift}px`,
              "--opacity": opacity,
            }}
          />
        ))}
      </div>
      <div className="auth-layout">
        <aside className="auth-left">
          <Brand />
          <div className="auth-hero">
            <h1>Um lugar para guardar suas ideias e organizar sua rotina.</h1>
            <p>Suas anotações, registros do dia e planos semanais.</p>
          </div>
        </aside>
        <main className="auth-right">
          <Brand mobile />
          <section className="auth-box" aria-labelledby="auth-title">
            {recovery && step < 3 && (
              <ol className="auth-steps" aria-label="Etapas da recuperação">
                {["E-mail", "Código", "Nova senha"].map((label, index) => (
                  <li
                    key={label}
                    className={index <= step ? "active" : ""}
                    aria-current={index === step ? "step" : undefined}
                  >
                    <span>
                      {index < step ? <Check size={15} /> : index + 1}
                    </span>
                    {label}
                  </li>
                ))}
              </ol>
            )}
            <h2
              id="auth-title"
              className={description ? "" : "auth-title-only"}
            >
              {heading}
            </h2>
            {description && <p className="auth-description">{description}</p>}
            {error && (
              <p className="auth-error" role="alert">
                {error}
              </p>
            )}
            {message && (
              <p className="auth-message" role="status">
                {message}
              </p>
            )}
            {recovery && step === 3 ? (
              <Link className="auth-submit" to="/login">
                Voltar ao login <ArrowRight size={16} />
              </Link>
            ) : (
              <form onSubmit={submit} aria-busy={busy}>
                <fieldset disabled={busy}>
                  {mode === "register" && (
                    <div className="auth-field">
                      <label htmlFor="name">Nome de usuário</label>
                      <input
                        id="name"
                        name="name"
                        value={form.name}
                        onChange={change}
                        maxLength={100}
                        autoComplete="name"
                        required
                      />
                    </div>
                  )}
                  {mode === "login" && (
                    <div className="auth-field">
                      <label htmlFor="identifier">
                        E-mail ou nome de usuário
                      </label>
                      <input
                        id="identifier"
                        name="identifier"
                        value={form.identifier}
                        onChange={change}
                        autoComplete="username"
                        autoCapitalize="none"
                        required
                      />
                    </div>
                  )}
                  {(mode === "register" || (recovery && step === 0)) && (
                    <div className="auth-field">
                      <label htmlFor="email">E-mail cadastrado</label>
                      <input
                        id="email"
                        name="email"
                        type="email"
                        value={form.email}
                        onChange={change}
                        autoComplete="email"
                        required
                        maxLength={255}
                      />
                    </div>
                  )}
                  {recovery && step === 1 && (
                    <>
                      <div className="auth-field">
                        <label htmlFor="code">Código de verificação</label>
                        <input
                          id="code"
                          name="code"
                          className="auth-code"
                          value={form.code}
                          onChange={change}
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          pattern="[0-9]{6}"
                          maxLength={6}
                          placeholder="000000"
                          required
                        />
                      </div>
                      <p className="auth-hint">
                        Validade de 10 minutos a partir do envio. Máximo de
                        cinco tentativas.
                      </p>
                    </>
                  )}
                  {(!recovery || step === 2) && (
                    <PasswordField
                      key={`${mode}-${step}`}
                      label={recovery ? "Nova senha" : "Senha"}
                      name="password"
                      value={form.password}
                      onChange={change}
                      autoComplete={
                        mode === "login" ? "current-password" : "new-password"
                      }
                    />
                  )}
                  {(mode === "register" || (recovery && step === 2)) && (
                    <>
                      <PasswordField
                        label="Confirmar senha"
                        name="confirm"
                        value={form.confirm}
                        onChange={change}
                        autoComplete="new-password"
                      />
                      <p className="auth-hint">Mínimo de 6 caracteres.</p>
                    </>
                  )}
                  <button className="auth-submit" type="submit" disabled={busy}>
                    {busy ? (
                      <>
                        <LoaderCircle className="auth-spin" size={16} />{" "}
                        Enviando...
                      </>
                    ) : (
                      <>
                        {action}
                        <ArrowRight size={16} aria-hidden="true" />
                      </>
                    )}
                  </button>
                </fieldset>
              </form>
            )}
            {recovery && step === 1 && (
              <div className="auth-links">
                <button
                  type="button"
                  disabled={busy || cooldown > 0}
                  onClick={resend}
                >
                  {cooldown ? `Reenviar em ${cooldown}s` : "Reenviar código"}
                </button>
                <button type="button" disabled={busy} onClick={restart}>
                  Alterar e-mail
                </button>
              </div>
            )}
            {recovery && step === 2 && (
              <div className="auth-links">
                <button type="button" disabled={busy} onClick={restart}>
                  Solicitar outro código
                </button>
              </div>
            )}
            {(!recovery || step < 3) && (
              <div className="auth-links">
                {mode === "login" ? (
                  <>
                    <Link to="/register">Criar uma conta</Link>
                    <Link to="/forgot-password">Esqueci a senha</Link>
                  </>
                ) : (
                  <Link
                    to="/login"
                    aria-disabled={busy}
                    onClick={(event) => {
                      if (busy) event.preventDefault();
                    }}
                  >
                    Voltar ao login
                  </Link>
                )}
              </div>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}
