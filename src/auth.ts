import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import NextAuth, { CredentialsSignin, type User } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import GitHub from "next-auth/providers/github";

import authConfig, { CREDENTIALS_FIELDS } from "@/auth.config";
import { prisma } from "@/lib/prisma";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { checkOtherDevice, checkToken } from "@/lib/session/auth-callbacks";
import { consumeTakeoverToken } from "@/lib/session/takeover";
import { signInSchema, takeoverTokenSchema } from "@/lib/validations/auth";

export const EMAIL_NOT_VERIFIED = "email_not_verified";

export const RATE_LIMITED = "rate_limited";

// Internal provider used only by the "Yes, continue here" action.
export const TAKEOVER_PROVIDER = "takeover";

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

function toAuthUser(user: Pick<User, "id" | "name" | "email" | "image">) {
  return { id: user.id, name: user.name, email: user.email, image: user.image };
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

        return toAuthUser(user);
      },
    }),
    // Finishes a sign-in that was paused because another device was in use.
    // The token is single use and was issued only after a successful sign-in.
    Credentials({
      id: TAKEOVER_PROVIDER,
      name: "Continue on this device",
      credentials: { token: {} },
      async authorize(credentials, request) {
        const parsed = takeoverTokenSchema.safeParse(credentials);
        if (!parsed.success) {
          return null;
        }
        const limit = await rateLimit("takeover", getClientIp(request.headers));
        if (!limit.success) {
          throw new RateLimited(limit.reset);
        }

        const userId = await consumeTakeoverToken(parsed.data.token);
        const user = userId ? await prisma.user.findUnique({ where: { id: userId } }) : null;
        return user ? toAuthUser(user) : null;
      },
    }),
  ],
  callbacks: {
    signIn({ user, account }) {
      if (account?.provider === TAKEOVER_PROVIDER) {
        return true;
      }
      return checkOtherDevice(user.id);
    },
    async jwt({ token, trigger }) {
      try {
        return await checkToken(token, trigger);
      } catch (error) {
        // A failed sign-in must fail. For an existing token, a thrown error makes
        // Auth.js clear the cookie, so a database blip during polling would sign
        // the user out; keep the token instead (nothing works without the DB anyway).
        if (trigger) throw error;
        console.error("Checking the session failed; keeping the token", error);
        return token;
      }
    },
    session({ session, token }) {
      if (token.sub) {
        session.user.id = token.sub;
      }
      return session;
    },
  },
});
