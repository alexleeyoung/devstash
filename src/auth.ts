import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import GitHub from "next-auth/providers/github";

import authConfig, { CREDENTIALS_FIELDS } from "@/auth.config";
import { prisma } from "@/lib/prisma";
import { signInSchema } from "@/lib/validations/auth";

export const EMAIL_NOT_VERIFIED = "email_not_verified";

class EmailNotVerified extends CredentialsSignin {
  code = EMAIL_NOT_VERIFIED;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  providers: [
    GitHub,
    Credentials({
      credentials: CREDENTIALS_FIELDS,
      async authorize(credentials) {
        const parsed = signInSchema.safeParse(credentials);
        if (!parsed.success) {
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email },
        });
        // GitHub-only users have no password and can't use credentials sign-in.
        if (!user?.password) {
          return null;
        }

        const valid = await bcrypt.compare(parsed.data.password, user.password);
        if (!valid) {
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
    session({ session, token }) {
      if (token.sub) {
        session.user.id = token.sub;
      }
      return session;
    },
  },
});
