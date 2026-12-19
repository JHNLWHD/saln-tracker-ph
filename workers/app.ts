import { createRequestHandler } from "react-router";
import { servePdf, type Assets, type Pdf } from "./pdf";

const handler = createRequestHandler(() => import("virtual:react-router/server-build"), import.meta.env.MODE);

export default {
  async fetch(request: Request, env: { ASSETS: Assets }) {
    const url = new URL(request.url);
    if (!import.meta.env.DEV && url.protocol === "http:" && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
      url.protocol = "https:";
      return Response.redirect(url.href, 308);
    }

    if (request.method === "GET" || request.method === "HEAD") {
      const asset = await env.ASSETS.fetch(request);
      if (asset.status !== 404) return asset;

      // Small PDFs are ordinary assets. Only consult the index for a missing legacy PDF.
      if (url.pathname.startsWith("/saln/") && url.pathname.endsWith(".pdf")) {
        const index = await env.ASSETS.fetch(new URL("/pdf-parts/index.json", url));
        if (index.ok) {
          const documents: Record<string, Pdf> = await index.json();
          if (Object.hasOwn(documents, url.pathname)) return servePdf(request, env.ASSETS, documents[url.pathname]);
        }
      }
    }

    // Cloudflare sets this header at the edge and replaces any value a visitor sends, so the Source Tip rate limit can trust it.
    return handler(request, { ip: request.headers.get("CF-Connecting-IP") ?? undefined });
  },
};
