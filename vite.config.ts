import { reactRouter } from "@react-router/dev/vite";
import autoprefixer from "autoprefixer";
import tailwindcss from "tailwindcss";
import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";
import netlifyPlugin from "@netlify/vite-plugin-react-router";

// Netlify sets no Archive variables for PR previews, so the Functions would fail on Turso. Bake in the saved public copy for them only.
const savedCopy = process.env.CONTEXT === 'deploy-preview' && !process.env.ARCHIVE_ADAPTER
  ? { 'process.env.ARCHIVE_ENVIRONMENT': '"preview"', 'process.env.ARCHIVE_ADAPTER': '"local"' }
  : {};

export default defineConfig({
  define: { 'process.env.ARCHIVE_RELEASE_REVISION': JSON.stringify(process.env.COMMIT_REF || process.env.GITHUB_SHA || 'local'), ...savedCopy },
  css: {
    postcss: {
      plugins: [tailwindcss, autoprefixer],
    },
  },
  plugins: [reactRouter(), tsconfigPaths(), netlifyPlugin()],
  optimizeDeps: {
    include: ["posthog-js/react"],
  },
  ssr: {
    noExternal: ['posthog-js', 'posthog-js/react']
  }
});
