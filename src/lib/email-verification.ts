import { createHash, randomBytes } from "node:crypto";

import { sendVerificationEmail } from "@/lib/email";
import { prisma } from "@/lib/prisma";

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
// Minimum gap between two verification emails to the same address.
const RESEND_COOLDOWN_MS = 60 * 1000;

export type VerifyEmailResult = "verified" | "invalid" | "expired";

// Only the hash is stored, so a leaked database row can't be used as a link.
function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function getAppUrl() {
  return (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");
}

interface VerificationRecipient {
  email: string;
  name: string | null;
}

// Replaces any pending token for the email and sends a fresh link.
// Returns false if the email could not be sent.
export async function sendVerificationLink({ email, name }: VerificationRecipient) {
  const latest = await prisma.verificationToken.findFirst({
    where: { identifier: email },
    orderBy: { expires: "desc" },
    select: { expires: true },
  });
  const issuedAt = latest ? latest.expires.getTime() - TOKEN_TTL_MS : 0;
  if (Date.now() - issuedAt < RESEND_COOLDOWN_MS) {
    return true;
  }

  const token = randomBytes(32).toString("base64url");
  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { identifier: email } }),
    prisma.verificationToken.create({
      data: {
        identifier: email,
        token: hashToken(token),
        expires: new Date(Date.now() + TOKEN_TTL_MS),
      },
    }),
  ]);

  const url = `${getAppUrl()}/api/auth/verify-email?token=${token}`;
  return sendVerificationEmail({ to: email, name, url });
}

export async function verifyEmailToken(token: string): Promise<VerifyEmailResult> {
  const record = await prisma.verificationToken.findUnique({
    where: { token: hashToken(token) },
  });
  if (!record) {
    return "invalid";
  }
  if (record.expires.getTime() < Date.now()) {
    await prisma.verificationToken.deleteMany({ where: { token: record.token } });
    return "expired";
  }

  const [updated] = await prisma.$transaction([
    prisma.user.updateMany({
      where: { email: record.identifier, emailVerified: null },
      data: { emailVerified: new Date() },
    }),
    prisma.verificationToken.deleteMany({ where: { identifier: record.identifier } }),
  ]);
  if (updated.count === 0) {
    // Either already verified or the account no longer exists.
    const user = await prisma.user.findUnique({
      where: { email: record.identifier },
      select: { emailVerified: true },
    });
    return user?.emailVerified ? "verified" : "invalid";
  }
  return "verified";
}
