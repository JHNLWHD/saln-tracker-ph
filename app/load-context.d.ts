import "react-router";

declare module "react-router" {
  interface AppLoadContext {
    /** The visitor's address from Cloudflare. Undefined in local development. */
    ip?: string;
  }
}
