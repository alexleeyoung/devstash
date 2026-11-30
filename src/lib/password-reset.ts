import bcrypt from "bcryptjs";
import { connection } from "next/server";

import { sendPasswordResetEmail } from "@/lib/email";
import { prisma } from "@/lib/prisma";
import { PASSWORD_RESET_PREFIX, generateToken, getAppUrl, hashToken } from "@/lib/tokens";

const TOKEN_TTL_MS = 60 * 60 * 1000;
// Minimum gap between two reset emails to the same address.
const RESEND_COOLDOWN_MS = 60 * 1000;
// Same cost as registration and the seed.
const BCRYPT_ROUNDS = 12;

export type ResetTokenStatus = "valid" | "invalid" | "expired";
export type ResetPasswordResult = "reset" | "invalid" | "expired";

export const RESET_LINK_ERRORS = {
  expired: "This reset link has expired. Request a new one.",
  invalid: "This reset link is invalid or has already been used.",
} as const;

interface ResetRecipient {
  email: string;
  name: string | null;
}

// Replaces any pending reset token for the email and sends a fresh link.
// Returns false if the email could not be sent.
export async function sendPasswordResetLink({ email, name }: ResetRecipient) {
  const identifier = `${PASSWORD_RESET_PREFIX}${email}`;
  const latest = await prisma.verificationToken.findFirst({
    where: { identifier },
    orderBy: { expires: "desc" },
    select: { expires: true },
  });
  const issuedAt = latest ? latest.expires.getTime() - TOKEN_TTL_MS : 0;
  if (Date.now() - issuedAt < RESEND_COOLDOWN_MS) {
    return true;
  }

  const token = generateToken();
  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { identifier } }),
    prisma.verificationToken.create({
      data: { identifier, token: hashToken(token), expires: new Date(Date.now() + TOKEN_TTL_MS) },
    }),
  ]);

  const url = `${getAppUrl()}/reset-password?token=${token}`;
  return sendPasswordResetEmail({ to: email, name, url });
}

async function findResetToken(token: string) {
  const record = await prisma.verificationToken.findUnique({
    where: { token: hashToken(token) },
  });
  // An email verification token must not reset a password.
  if (!record || !record.identifier.startsWith(PASSWORD_RESET_PREFIX)) {
    return { status: "invalid" as const };
  }
  if (record.expires.getTime() < Date.now()) {
    return { status: "expired" as const };
  }
  return {
    status: "valid" as const,
    token: record.token,
    identifier: record.identifier,
    email: record.identifier.slice(PASSWORD_RESET_PREFIX.length),
  };
}

// Read-only check for the reset page, so the form is only shown for usable links.
export async function checkPasswordResetToken(token: string): Promise<ResetTokenStatus> {
  // Render at request time: the Neon driver otherwise breaks prerendering.
  await connection();
  return (await findResetToken(token)).status;
}

export async function resetPasswordWithToken(
  token: string,
  password: string,
): Promise<ResetPasswordResult> {
  const record = await findResetToken(token);
  if (record.status !== "valid") {
    return record.status;
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  // Claim the token first so a link can only be used once, even on double submits.
  const claimed = await prisma.verificationToken.deleteMany({ where: { token: record.token } });
  if (claimed.count === 0) {
    return "invalid";
  }

  const [updated] = await prisma.$transaction([
    // Bumping sessionVersion signs out every existing session.
    prisma.user.updateMany({
      where: { email: record.email },
      data: { password: passwordHash, sessionVersion: { increment: 1 } },
    }),
    // Opening the emailed link proves the user owns the address.
    prisma.user.updateMany({
      where: { email: record.email, emailVerified: null },
      data: { emailVerified: new Date() },
    }),
    prisma.verificationToken.deleteMany({ where: { identifier: record.identifier } }),
  ]);
  return updated.count > 0 ? "reset" : "invalid";
}
