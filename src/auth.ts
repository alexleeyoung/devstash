import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import GitHub from "next-auth/providers/github";

import authConfig, { CREDENTIALS_FIELDS } from "@/auth.config";
import { prisma } from "@/lib/prisma";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { signInSchema } from "@/lib/validations/auth";

export const EMAIL_NOT_VERIFIED = "email_not_verified";

export const RATE_LIMITED = "rate_limited";

// bcrypt hash (12 rounds, same cost as real ones) of a random string nobody knows,
// compared against when there's no real hash so every sign-in takes the same time.
const DUMMY_HASH = "$2b$12$96n0Cbk1Q/fhk31W5FCEXu918sVgmgIWMFBCVWmEVFLDsqpLBmEBC";

class EmailNotVerified extends CredentialsSignin {
  code = EMAIL_NOT_VERIFIED;
}

export class RateLimited extends CredentialsSignin {
  code = RATE_LIMITED;

  constructor(public readonly reset: number) {
    super();
  }
}

export const { handlers, auth, signIn, signOut, unstable_update } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  providers: [
    GitHub,
    Credentials({
      credentials: CREDENTIALS_FIELDS,
      async authorize(credentials, request) {
        const parsed = signInSchema.safeParse(credentials);
        if (!parsed.success) {
          return null;
        }

        // Checked here, not in the sign-in action, so direct POSTs to
        // /api/auth/callback/credentials are limited too. Runs before bcrypt.
        const limit = await rateLimit("login", getClientIp(request.headers), parsed.data.email);
        if (!limit.success) {
          throw new RateLimited(limit.reset);
        }

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email },
        });
        // Always run bcrypt so unknown emails take as long as registered ones.
        // GitHub-only users have no password and can't use credentials sign-in.
        const valid = await bcrypt.compare(parsed.data.password, user?.password ?? DUMMY_HASH);
        if (!user?.password || !valid) {
          return null;
        }
        // Checked after the password, so it can't reveal which emails are registered.
        if (!user.emailVerified) {
          throw new EmailNotVerified();
        }

        return { id: user.id, name: user.name, email: user.email, image: user.image };
      },
    }),
  ],
  callbacks: {
    // Rejects tokens issued before the last password change (or for deleted users),
    // and refreshes the version on sign-in and on unstable_update().
    async jwt({ token, trigger }) {
      if (!token.sub) {
        return token;
      }
      const user = await prisma.user.findUnique({
        where: { id: token.sub },
        select: { sessionVersion: true },
      });
      if (!user) {
        return null;
      }
      if (trigger === "signIn" || trigger === "signUp" || trigger === "update") {
        return { ...token, sessionVersion: user.sessionVersion };
      }
      // Tokens issued before this check existed have no version and count as 0.
      return (token.sessionVersion ?? 0) === user.sessionVersion ? token : null;
    },
    session({ session, token }) {
      if (token.sub) {
        session.user.id = token.sub;
      }
      return session;
    },
  },
});
