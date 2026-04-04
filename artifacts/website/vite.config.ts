import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import runtimeErrorOverlay from "@replit/vite-plugin-runtime-error-modal";

const rawPort = process.env.PORT;
const port = rawPort ? Number(rawPort) : 19161;

const basePath = process.env.BASE_PATH ?? "/";

// OG 이미지 절대 URL에 사용할 사이트 URL 자동 설정
// 우선순위: VITE_SITE_URL 환경변수 > REPLIT_DOMAINS(배포 도메인) > localhost
if (!process.env.VITE_SITE_URL) {
  const replitDomains = process.env.REPLIT_DOMAINS;
  if (replitDomains) {
    // REPLIT_DOMAINS may contain comma-separated values; take the first
    const primaryDomain = replitDomains.split(",")[0].trim();
    process.env.VITE_SITE_URL = `https://${primaryDomain}`;
  } else {
    process.env.VITE_SITE_URL = `http://localhost:${rawPort ?? 19161}`;
  }
}

export default defineConfig({
  base: basePath,
  plugins: [
    react(),
    tailwindcss(),
    runtimeErrorOverlay(),
    ...(process.env.NODE_ENV !== "production" &&
    process.env.REPL_ID !== undefined
      ? [
          await import("@replit/vite-plugin-cartographer").then((m) =>
            m.cartographer({
              root: path.resolve(import.meta.dirname, ".."),
            }),
          ),
          await import("@replit/vite-plugin-dev-banner").then((m) =>
            m.devBanner(),
          ),
        ]
      : []),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "@assets": path.resolve(import.meta.dirname, "..", "..", "attached_assets"),
    },
    dedupe: ["react", "react-dom"],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
  },
  server: {
    port,
    host: "0.0.0.0",
    allowedHosts: true,
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
  preview: {
    port,
    host: "0.0.0.0",
    allowedHosts: true,
  },
});
