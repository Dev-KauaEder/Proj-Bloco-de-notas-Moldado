import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import {
  isThemePreference,
  resolveAppearance,
  readAppearance,
  rememberAppearance,
} from "../src/appearance.js";
const script = readFileSync(
  new URL("../public/theme-init.js", import.meta.url),
  "utf8",
);
function early(stored, systemDark, path = "/", search = "", denied = false) {
  const root = { dataset: {} },
    meta = { content: "" };
  vm.runInNewContext(script, {
    localStorage: {
      getItem() {
        if (denied) throw Error("denied");
        return stored;
      },
    },
    matchMedia: () => ({ matches: systemDark }),
    location: { pathname: path, search },
    URLSearchParams,
    document: { documentElement: root, querySelector: () => meta },
  });
  return { theme: root.dataset.theme, color: meta.content };
}
test("opções permitidas e valores inválidos", () => {
  for (const v of ["light", "dark", "system"])
    assert.equal(isThemePreference(v), true);
  for (const v of [null, "x", "<script>"])
    assert.equal(isThemePreference(v), false);
});
test("tema manual prevalece sobre sistema", () => {
  assert.equal(resolveAppearance("dark", false), "dark");
  assert.equal(resolveAppearance("light", true), "light");
});
test("automático acompanha sistema", () => {
  assert.equal(resolveAppearance("system", true), "dark");
  assert.equal(resolveAppearance("system", false), "light");
});
test("inicialização antecipada recupera tema", () => {
  assert.equal(early("dark", false).theme, "dark");
  assert.equal(early("light", true).theme, "light");
  assert.equal(early("dark", false).color, "#2B3039");
});
test("primeiro acesso e armazenamento indisponível usam sistema", () => {
  assert.equal(early(null, true).theme, "dark");
  assert.equal(early("invalid", false).theme, "light");
  assert.equal(early("dark", false, "/", "", true).theme, "light");
});
test("iframe inicia com tema resolvido pelo React", () => {
  assert.equal(
    early("light", false, "/meu-espaco-original.html", "?theme=dark").theme,
    "dark",
  );
  assert.equal(
    early("dark", true, "/meu-espaco-original.html", "?theme=light").theme,
    "light",
  );
  assert.equal(
    early("light", false, "/meu-espaco-original.html", "?theme=invalid").theme,
    "light",
  );
});
test("armazenamento contém apenas preferência não sensível", () => {
  const data = new Map();
  globalThis.localStorage = {
    getItem: (key) => data.get(key),
    setItem: (key, value) => data.set(key, value),
  };
  try {
    assert.equal(readAppearance(), null);
    rememberAppearance("dark");
    rememberAppearance("invalid");
    assert.deepEqual([...data], [["nook.appearance", "dark"]]);
    assert.equal(readAppearance(), "dark");
  } finally {
    delete globalThis.localStorage;
  }
});
