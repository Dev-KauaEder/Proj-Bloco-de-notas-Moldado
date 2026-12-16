import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

function pwaServiceWorker() {
  let projectRoot;
  return {
    name: "meu-espaco-pwa-service-worker",
    apply: "build",
    configResolved(config) {
      projectRoot = config.root;
    },
    async closeBundle() {
      const outputDir = resolve(projectRoot, "dist");
      const publicDir = resolve(projectRoot, "public");
      const files = [];
      async function collectFiles(directory) {
        for (const entry of await readdir(directory, { withFileTypes: true })) {
          const path = resolve(directory, entry.name);
          if (entry.isDirectory()) await collectFiles(path);
          else files.push(path);
        }
      }
      await collectFiles(outputDir);

      const precache = [];
      const versionHash = createHash("sha256");
      for (const path of files) {
        const relativePath = path
          .slice(outputDir.length + 1)
          .split(sep)
          .join("/");
        if (relativePath === "service-worker.js") continue;
        if (
          ["imagens/cozy-workspace.png", "imagens/splash-preview.png"].includes(
            relativePath,
          )
        )
          continue;
        const isViteAsset = /^assets\/.+\.(?:js|css)$/.test(relativePath);
        const isPublicAsset =
          relativePath !== "index.html" && !relativePath.startsWith("assets/");
        if (!isViteAsset && !isPublicAsset && relativePath !== "index.html")
          continue;
        const content = await readFile(path);
        const url =
          relativePath === "index.html" ? "/index.html" : `/${relativePath}`;
        precache.push(url);
        versionHash.update(url);
        versionHash.update(content);
      }

      const workerPath = resolve(publicDir, "service-worker.js");
      const template = await readFile(workerPath, "utf8");
      const worker = template
        .replaceAll("__BUILD_VERSION__", versionHash.digest("hex").slice(0, 16))
        .replace("__PRECACHE_URLS__", JSON.stringify(precache));
      await writeFile(resolve(outputDir, "service-worker.js"), worker);
    },
  };
}

export default defineConfig({
  plugins: [react(), pwaServiceWorker()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: { "/api": { target: "http://localhost:5002", changeOrigin: false } },
  },
});
