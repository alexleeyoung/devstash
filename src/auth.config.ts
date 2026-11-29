import type { NextAuthConfig } from "next-auth";
import GitHub from "next-auth/providers/github";

// Edge-safe config shared with the proxy: providers only, no database adapter.
export default {
  providers: [GitHub],
} satisfies NextAuthConfig;
