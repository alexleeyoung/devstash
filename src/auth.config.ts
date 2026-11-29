import type { NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import GitHub from "next-auth/providers/github";

export const CREDENTIALS_FIELDS = {
  email: { label: "Email", type: "email" },
  password: { label: "Password", type: "password" },
};

// Edge-safe config shared with the proxy: no database adapter, and the
// Credentials provider is a placeholder that auth.ts replaces with real validation.
export default {
  pages: { signIn: "/sign-in" },
  providers: [
    GitHub,
    Credentials({
      credentials: CREDENTIALS_FIELDS,
      authorize: () => null,
    }),
  ],
} satisfies NextAuthConfig;
