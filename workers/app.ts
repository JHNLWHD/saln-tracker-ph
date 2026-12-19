import { createRequestHandler } from "react-router";

const handler = createRequestHandler(() => import("virtual:react-router/server-build"), import.meta.env.MODE);

export default {
  fetch(request: Request) {
    // Cloudflare sets this header at the edge and replaces any value a visitor sends, so the Source Tip rate limit can trust it.
    return handler(request, { ip: request.headers.get("CF-Connecting-IP") ?? undefined });
  },
};
