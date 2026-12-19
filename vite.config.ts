import { reactRouter } from "@react-router/dev/vite";
import autoprefixer from "autoprefixer";
import tailwindcss from "tailwindcss";
import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { cloudflare } from "@cloudflare/vite-plugin";

// Cloudflare builds a preview for every other branch, and it has no Archive variables, so the Worker would fail on Turso. Bake in the saved public copy for those builds only.
const savedCopy = process.env.WORKERS_CI_BRANCH && process.env.WORKERS_CI_BRANCH !== 'main' && !process.env.ARCHIVE_ADAPTER
  ? { 'process.env.ARCHIVE_ENVIRONMENT': '"preview"', 'process.env.ARCHIVE_ADAPTER': '"local"' }
  : {};

export default defineConfig({
  define: { 'process.env.ARCHIVE_RELEASE_REVISION': JSON.stringify(process.env.WORKERS_CI_COMMIT_SHA || process.env.GITHUB_SHA || 'local'), ...savedCopy },
  css: {
    postcss: {
      plugins: [tailwindcss, autoprefixer],
    },
  },
  plugins: [cloudflare({ viteEnvironment: { name: "ssr" } }), reactRouter(), tsconfigPaths()],
  optimizeDeps: {
    include: ["posthog-js/react"],
  },
  ssr: {
    noExternal: ['posthog-js', 'posthog-js/react']
  }
});
