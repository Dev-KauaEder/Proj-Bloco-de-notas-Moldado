import { useId, useRef, useState } from "react";
import { BookOpen, Sun, Moon, MonitorSmartphone } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../App";

const choices = [
  { value: "light", label: "Claro", Icon: Sun },
  { value: "dark", label: "Escuro", Icon: Moon },
  {
    value: "system",
    label: "Automático",
    description: "Acompanha a aparência do dispositivo.",
    Icon: MonitorSmartphone,
  },
];

function ThemeChoices({
  value,
  onChange,
  disabled = false,
  previews = false,
  horizontal = false,
  compact = false,
}) {
  const group = useId();
  return (
    <fieldset
      className={`theme-choices${horizontal ? " theme-choices-horizontal" : ""}${compact ? " theme-choices-compact" : ""}`}
      disabled={disabled}
    >
      <legend className="theme-legend">Tema da aplicação</legend>
      {choices.map(({ value: option, label, description, Icon }) => (
        <label
          key={option}
          className="theme-choice"
          data-selected={value === option}
        >
          {previews && (
            <div
              className={`theme-preview theme-preview-${option}`}
              aria-hidden="true"
            >
              <i />
              <b />
              <b />
              <em />
            </div>
          )}
          <Icon size={21} aria-hidden="true" />
          <span className="theme-choice-text">
            <strong>{label}</strong>
            {description && <small>{description}</small>}
          </span>
          <input
            type="radio"
            name={group}
            value={option}
            checked={value === option}
            onChange={() => onChange(option)}
          />
        </label>
      ))}
    </fieldset>
  );
}

export function AppearanceOnboarding({
  preference,
  theme,
  onPreview,
  onFinish,
}) {
  return (
    <main className="appearance-onboarding" data-theme={theme}>
      <section
        className="appearance-welcome"
        aria-labelledby="appearance-title"
      >
        <div className="appearance-brand">
          <BookOpen size={25} aria-hidden="true" /> <strong>Nook</strong>
        </div>
        <h1 id="appearance-title">Como você prefere seu ambiente?</h1>
        <p className="muted">Escolha a aparência que combina com você.</p>
        <ThemeChoices value={preference} onChange={onPreview} previews />
        <button
          type="button"
          className="primary"
          onClick={() => onFinish(preference)}
        >
          Continuar
        </button>
        <button
          type="button"
          className="appearance-skip"
          onClick={() => onFinish("system")}
        >
          Pular por enquanto
        </button>
        <p className="muted appearance-hint">
          Você poderá alterar sua escolha nas configurações.
        </p>
      </section>
    </main>
  );
}

export function AppearanceSettings() {
  const { user, setUser, themePreference, chooseAppearance, isOffline } =
    useAuth();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [success, setSuccess] = useState("");
  const saving = useRef(false);
  async function save(value) {
    if (saving.current || isOffline) return;
    saving.current = true;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const response = await api("/users/me/appearance", {
        method: "PATCH",
        body: { theme: value },
      });
      if (response?.data?.theme !== value)
        throw new Error("Não foi possível confirmar a preferência salva.");
      setUser((current) =>
        current?.id === user.id ? { ...current, theme: value } : current,
      );
      chooseAppearance(value);
      setSuccess("Aparência atualizada.");
    } catch (error) {
      setError(error.message);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  return (
    <section
      className="panel settings-form appearance-settings"
      aria-labelledby="appearance-settings-title"
      aria-busy={busy}
    >
      <h2 id="appearance-settings-title">Aparência</h2>

      <ThemeChoices
        value={themePreference}
        onChange={save}
        disabled={busy || isOffline}
        horizontal
        compact
      />
      {/* Contas anteriores ainda podem ter theme NULL; permitir salvar a escolha atual. */}
      {user.theme == null && (
        <button
          type="button"
          className="secondary"
          disabled={busy || isOffline}
          onClick={() => save(themePreference)}
        >
          Salvar aparência atual na conta
        </button>
      )}
      {isOffline && (
        <p className="muted">
          Conecte-se para salvar uma preferência na conta.
        </p>
      )}
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      {success && (
        <p className="notice success" role="status">
          {success}
        </p>
      )}
    </section>
  );
}
