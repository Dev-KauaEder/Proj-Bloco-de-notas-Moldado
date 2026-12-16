import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  createContext,
  useContext,
} from "react";
import { Routes, Route, Navigate, useNavigate } from "react-router-dom";
import { api, ApiConnectionError, markConnectionOffline } from "./api";
import Auth from "./pages/Auth";
import Profile from "./pages/Profile";
import SplashScreen from "./components/SplashScreen";
import { AppearanceOnboarding } from "./components/AppearanceSettings";
import {
  isThemePreference,
  readAppearance,
  rememberAppearance,
  resolveAppearance,
} from "./appearance";
import "./settings-theme.css";
const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);
function OriginalShell() {
  const { setUser, theme } = useAuth();
  const navigate = useNavigate();
  const initialTheme = useRef(theme);
  const frame = useRef(null);
  useEffect(() => {
    frame.current?.contentWindow?.postMessage(
      { type: "meu-espaco-theme", theme },
      location.origin,
    );
  }, [theme]);
  useEffect(() => {
    async function onMessage(event) {
      if (
        event.origin !== location.origin ||
        event.source !==
          document.querySelector("#original-interface")?.contentWindow
      )
        return;
      if (
        event.data?.type === "meu-espaco-connection" &&
        typeof event.data.online === "boolean"
      ) {
        window.dispatchEvent(
          new CustomEvent("meu-espaco:connection-status", {
            detail: { online: event.data.online },
          }),
        );
        return;
      }
      if (event.data?.type === "meu-espaco-account") navigate("/settings");
      if (event.data?.type === "meu-espaco-session-expired") {
        setUser(null);
        navigate("/login");
      }
      if (event.data?.type === "meu-espaco-logout") {
        try {
          await api("/auth/logout", { method: "POST" });
        } finally {
          setUser(null);
          navigate("/login");
        }
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [navigate, setUser]);
  return (
    <iframe
      ref={frame}
      id="original-interface"
      title="Nook — Interface original"
      src={`/meu-espaco-original.html?theme=${initialTheme.current}`}
      onLoad={(event) =>
        event.currentTarget.contentWindow.postMessage(
          { type: "meu-espaco-theme", theme },
          location.origin,
        )
      }
      style={{
        display: "block",
        width: "100%",
        height: "100dvh",
        border: 0,
        margin: 0,
        padding: 0,
      }}
    />
  );
}
function SettingsShell() {
  const navigate = useNavigate(),
    { theme } = useAuth();
  return (
    <div className="settings-page" data-theme={theme}>
      <div
        className="settings-shell"
        data-theme={theme}
        style={{ padding: "24px", maxWidth: "780px", margin: "auto" }}
      >
        <button
          onClick={() => navigate("/")}
          style={{ padding: "10px 16px", marginBottom: 16 }}
        >
          ← Voltar ao Nook
        </button>
        <Profile />
      </div>
    </div>
  );
}

function StartupIssue({ onRetry, checking, error }) {
  const title = error ? "Não foi possível iniciar" : "Sem conexão";
  const description = error
    ? "Não foi possível verificar sua sessão. Confira a conexão e tente novamente."
    : "Conecte-se à internet para consultar os registros armazenados no servidor. Seus dados pessoais não são salvos neste dispositivo.";
  return (
    <main className="offline-screen">
      <section
        className="offline-card"
        aria-labelledby="startup-issue-title"
        role={error ? "alert" : "region"}
      >
        <div className="offline-icon" aria-hidden="true">
          !
        </div>
        <h1 id="startup-issue-title">{title}</h1>
        <p>{description}</p>
        <button
          className="primary"
          type="button"
          onClick={onRetry}
          disabled={checking}
        >
          {checking ? "Verificando..." : "Tentar novamente"}
        </button>
      </section>
    </main>
  );
}

function ConnectionNotice({ onRetry, checking, theme }) {
  return (
    <div
      className="connection-notice"
      data-theme={theme}
      role="status"
      aria-live="polite"
    >
      <span>
        Sem conexão. Os dados já carregados continuam disponíveis; conecte-se
        para consultar ou salvar alterações.
      </span>
      <button type="button" onClick={onRetry} disabled={checking}>
        {checking ? "Verificando..." : "Tentar novamente"}
      </button>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [devicePreference, setDevicePreference] = useState(readAppearance);
  const [previewPreference, setPreviewPreference] = useState("system");
  const [systemDark, setSystemDark] = useState(
    () => matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const themePreference = isThemePreference(user?.theme)
    ? user.theme
    : devicePreference || (!user ? previewPreference : "system");
  const theme = resolveAppearance(themePreference, systemDark);
  const chooseAppearance = useCallback((value) => {
    if (!isThemePreference(value)) return;
    rememberAppearance(value);
    setDevicePreference(value);
  }, []);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemDark(media.matches);
    media.addEventListener("change", update);
    update();
    return () => media.removeEventListener("change", update);
  }, []);
  // Uma conta existente não é obrigada a refazer o onboarding.
  useEffect(() => {
    if (user && isThemePreference(user.theme)) chooseAppearance(user.theme);
    else if (user && !devicePreference) chooseAppearance("system");
  }, [user, devicePreference, chooseAppearance]);
  const [startupStatus, setStartupStatus] = useState("checking"),
    [startupError, setStartupError] = useState("");
  const [connectionOnline, setConnectionOnline] = useState(
      () => navigator.onLine,
    ),
    [checkingConnection, setCheckingConnection] = useState(false);
  const connectionCheck = useRef(null);
  const startupRequestStarted = useRef(false);
  const splashIntroComplete = useRef(false);
  const sessionCheck = useRef(null);
  const retryConnection = useRef(() => {});
  const [splashMounted, setSplashMounted] = useState(true);
  const [splashIntroDone, setSplashIntroDone] = useState(false);
  const [splashExiting, setSplashExiting] = useState(false);
  const isOffline = !navigator.onLine || !connectionOnline;
  const verifySession = useCallback(() => {
    if (sessionCheck.current) return sessionCheck.current;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    setCheckingConnection(true);
    const request = api("/auth/me", { signal: controller.signal })
      .then((response) => {
        setUser(response.data.user);
        setStartupError("");
        setStartupStatus("ready");
        setConnectionOnline(true);
      })
      .catch((error) => {
        if (error instanceof ApiConnectionError) {
          setStartupStatus("offline");
          setConnectionOnline(false);
          return;
        }
        if (error.status === 401) {
          setUser(null);
          setStartupError("");
          setStartupStatus("ready");
          setConnectionOnline(true);
          return;
        }
        setStartupError(
          error.name === "AbortError"
            ? "A verificação da sessão demorou demais."
            : error.message || "Ocorreu um erro inesperado.",
        );
        setStartupStatus("error");
      })
      .finally(() => {
        window.clearTimeout(timeout);
        sessionCheck.current = null;
        setCheckingConnection(false);
      });
    sessionCheck.current = request;
    return request;
  }, []);
  const handleSplashIntroComplete = useCallback(() => {
    if (splashIntroComplete.current) return;
    splashIntroComplete.current = true;
    setSplashIntroDone(true);
  }, []);
  const handleSplashExitComplete = useCallback(
    () => setSplashMounted(false),
    [],
  );
  useEffect(() => {
    const onConnectionStatus = (event) =>
      setConnectionOnline(event.detail.online);
    const onOffline = () => {
      markConnectionOffline();
      setConnectionOnline(false);
      setStartupStatus((current) =>
        current === "checking" ? "offline" : current,
      );
    };
    const checkConnection = () => {
      const iframe = document.querySelector("#original-interface");
      if (iframe?.contentWindow) {
        iframe.contentWindow.postMessage(
          { type: "meu-espaco-check-connection" },
          location.origin,
        );
        return;
      }
      if (connectionCheck.current) return connectionCheck.current;
      connectionCheck.current = verifySession().finally(() => {
        connectionCheck.current = null;
      });
      return connectionCheck.current;
    };
    retryConnection.current = checkConnection;
    window.addEventListener("meu-espaco:connection-status", onConnectionStatus);
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", checkConnection);
    if (!navigator.onLine) onOffline();
    return () => {
      window.removeEventListener(
        "meu-espaco:connection-status",
        onConnectionStatus,
      );
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", checkConnection);
    };
  }, [verifySession]);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content =
      theme === "dark" ? "#2B3039" : "#cbd7e7";
  }, [theme]);
  useEffect(() => {
    if (startupRequestStarted.current) return;
    startupRequestStarted.current = true;
    verifySession();
  }, [verifySession]);
  useEffect(() => {
    if (startupStatus !== "checking" && splashIntroDone) setSplashExiting(true);
  }, [startupStatus, splashIntroDone]);
  useEffect(() => {
    const selector =
      'button.primary,form button[type="submit"],button[title^="Excluir"],button[title="Favoritar"],button[title="Fixar"],button.task-check';
    const updateControls = () =>
      document.querySelectorAll(selector).forEach((button) => {
        if (
          isOffline &&
          !button.disabled &&
          !button.closest(".connection-notice,.offline-card")
        ) {
          button.dataset.disabledWhileOffline = "true";
          button.disabled = true;
        } else if (
          !isOffline &&
          button.dataset.disabledWhileOffline === "true"
        ) {
          delete button.dataset.disabledWhileOffline;
          button.disabled = false;
        }
      });
    updateControls();
    const observer = new MutationObserver(updateControls);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [isOffline]);
  const retryStartup = () => {
    if (!navigator.onLine) {
      markConnectionOffline();
      setStartupStatus("offline");
      return;
    }
    setStartupError("");
    setStartupStatus("checking");
    verifySession();
  };
  let content;
  if (startupStatus === "checking") {
    content = <div className="startup-placeholder" aria-hidden="true" />;
  } else if (startupStatus === "error") {
    content = (
      <StartupIssue
        onRetry={retryStartup}
        checking={checkingConnection}
        error={startupError}
      />
    );
  } else if (startupStatus === "offline" || (!user && !connectionOnline)) {
    content = (
      <StartupIssue onRetry={retryStartup} checking={checkingConnection} />
    );
  } else if (!user && !devicePreference) {
    content = (
      <AppearanceOnboarding
        preference={themePreference}
        theme={theme}
        onPreview={setPreviewPreference}
        onFinish={chooseAppearance}
      />
    );
  } else {
    content = (
      <AuthContext.Provider
        value={{
          user,
          setUser,
          theme,
          themePreference,
          chooseAppearance,
          isOffline,
        }}
      >
        {user && isOffline && location.pathname === "/settings" && (
          <ConnectionNotice
            onRetry={() => retryConnection.current()}
            checking={checkingConnection}
            theme={theme}
          />
        )}
        <Routes>
          <Route
            path="/login"
            element={user ? <Navigate to="/" /> : <Auth />}
          />
          <Route
            path="/register"
            element={user ? <Navigate to="/" /> : <Auth />}
          />
          <Route
            path="/forgot-password"
            element={user ? <Navigate to="/" /> : <Auth />}
          />
          <Route
            path="/reset-password"
            element={user ? <Navigate to="/" /> : <Auth />}
          />
          <Route
            path="/settings"
            element={user ? <SettingsShell /> : <Navigate to="/login" />}
          />
          <Route
            path="/*"
            element={user ? <OriginalShell /> : <Navigate to="/login" />}
          />
        </Routes>
      </AuthContext.Provider>
    );
  }
  return (
    <>
      {content}
      {splashMounted && (
        <SplashScreen
          loading={startupStatus === "checking"}
          exiting={splashExiting}
          onIntroComplete={handleSplashIntroComplete}
          onExitComplete={handleSplashExitComplete}
        />
      )}
    </>
  );
}
