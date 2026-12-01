import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { fileURLToPath } from "url";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";

const srcDir = fileURLToPath(new URL("src", import.meta.url));

// OCR assets are served from our own origin under /ocr/ (never a CDN).
// Sources: tesseract.js worker, tesseract.js-core files, and the English
// language data kept in the receipts spike.
function ocrAssetFiles(): Map<string, string> {
  const root = fileURLToPath(new URL(".", import.meta.url));
  const files = new Map<string, string>();
  files.set("worker.min.js", join(root, "node_modules/tesseract.js/dist/worker.min.js"));
  const coreDir = join(root, "node_modules/tesseract.js-core");
  if (existsSync(coreDir)) {
    for (const name of readdirSync(coreDir)) {
      if (name.startsWith("tesseract-core") && (name.endsWith(".js") || name.endsWith(".wasm"))) {
        files.set(name, join(coreDir, name));
      }
    }
  }
  files.set("eng.traineddata", join(root, "spikes/receipts/eng.traineddata"));
  return files;
}

function ocrAssets(): Plugin {
  return {
    name: "hangori-ocr-assets",
    configureServer(server) {
      const files = ocrAssetFiles();
      server.middlewares.use("/ocr", (req, res, next) => {
        const name = decodeURIComponent((req.url ?? "").split("?")[0].replace(/^\//, ""));
        const path = files.get(name);
        if (!path || !existsSync(path)) return next();
        const type = name.endsWith(".wasm")
          ? "application/wasm"
          : name.endsWith(".js")
            ? "text/javascript"
            : "application/octet-stream";
        res.setHeader("Content-Type", type);
        res.end(readFileSync(path));
      });
    },
    generateBundle() {
      for (const [name, path] of ocrAssetFiles()) {
        if (!existsSync(path)) continue;
        this.emitFile({ type: "asset", fileName: `ocr/${name}`, source: readFileSync(path) });
      }
    },
  };
}

export default defineConfig({
  resolve: {
    alias: {
      "@": srcDir,
    },
  },
  plugins: [
    react(),
    ocrAssets(),
    VitePWA({
      registerType: "autoUpdate",
      strategies: "generateSW",
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg,json,ttf,txt}"],
        globIgnores: ["ocr/**"],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes("/ocr/"),
            handler: "CacheFirst",
            options: { cacheName: "ocr-assets-v1" },
          },
        ],
      },
      manifest: {
        name: "Hangori",
        short_name: "Hangori",
        description: "Save money on food. Feed your companion.",
        theme_color: "#fff6e4",
        background_color: "#fff6e4",
        display: "standalone",
        start_url: "/",
        icons: [
          {
            src: "/icons/icon-192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/icons/icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable",
          },
        ],
      },
    }),
  ],
});
