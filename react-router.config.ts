import type { Config } from "@react-router/dev/config";
import { preparePdfs } from "./scripts/prepare-pdfs";

export default {
  buildEnd: ({ reactRouterConfig }) => preparePdfs(reactRouterConfig.buildDirectory),
  ssr: true,
  future: { v8_viteEnvironmentApi: true },
} satisfies Config;
