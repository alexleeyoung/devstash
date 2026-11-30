import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    // Matches User.sessionVersion when the token was issued or last updated.
    sessionVersion?: number;
    // UserSession row for this sign-in; unset for the demo user.
    sessionId?: string;
  }
}
