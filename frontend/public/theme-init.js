// Preferência visual não sensível. Nenhum identificador, token ou registro pessoal é salvo.
(() => {
  let preference = "system";
  try {
    const stored = localStorage.getItem("nook.appearance");
    if (["light", "dark", "system"].includes(stored)) preference = stored;
  } catch {
    /* armazenamento indisponível */
  }
  let theme =
    preference === "system"
      ? matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : preference;
  // O iframe recebe somente a aparência já resolvida pelo React.
  if (location.pathname === "/meu-espaco-original.html") {
    const requested = new URLSearchParams(location.search).get("theme");
    if (["light", "dark"].includes(requested)) theme = requested;
  }
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = theme === "dark" ? "#2B3039" : "#cbd7e7";
})();
