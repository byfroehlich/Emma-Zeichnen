import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { defineConfig, type Plugin } from "vite";

const version = new Date().toISOString().slice(0, 16).replace("T", " ");

function listFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? listFiles(p) : [p];
  });
}

/** Erzeugt sw.js mit allen Dateien des Builds, damit die App komplett offline läuft. */
function offline(): Plugin {
  return {
    name: "offline-service-worker",
    apply: "build",
    generateBundle(_, bundle) {
      const pub = listFiles("public").map((p) => relative("public", p).replaceAll("\\", "/"));
      const files = ["./", ...Object.keys(bundle), ...pub].filter((f) => f !== "sw.js");
      const hash = createHash("sha256");
      for (const f of Object.values(bundle)) hash.update(f.type === "chunk" ? f.code : f.source);
      for (const p of pub) hash.update(readFileSync(join("public", p)));
      const cacheName = `malen-${hash.digest("hex").slice(0, 12)}`;
      const sw = readFileSync("src/sw-template.js", "utf8")
        .replace("__CACHE__", cacheName)
        .replace("__FILES__", JSON.stringify(files));
      this.emitFile({ type: "asset", fileName: "sw.js", source: sw });
    },
  };
}

export default defineConfig({
  base: "./",
  define: { __APP_VERSION__: JSON.stringify(version) },
  build: { target: "safari15", assetsInlineLimit: 0 },
  plugins: [offline()],
});
