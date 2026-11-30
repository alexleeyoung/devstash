import { cookies } from "next/headers";

import { prisma } from "@/lib/prisma";
import { TAKEOVER_PREFIX, generateToken, hashToken } from "@/lib/tokens";

// Holds the raw token between the sign-in and the "continue here" answer.
// httpOnly, so the token never reaches client JavaScript or the URL.
export const TAKEOVER_COOKIE = "pending_takeover";

const TAKEOVER_TTL_MS = 5 * 60 * 1000;

// Called from the signIn callback when another device is in use. Replaces any
// earlier request for the user and stores only the token's hash.
export async function createTakeoverRequest(userId: string) {
  const identifier = `${TAKEOVER_PREFIX}${userId}`;
  const token = generateToken();
  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { identifier } }),
    prisma.verificationToken.create({
      data: { identifier, token: hashToken(token), expires: new Date(Date.now() + TAKEOVER_TTL_MS) },
    }),
  ]);
  (await cookies()).set(TAKEOVER_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: TAKEOVER_TTL_MS / 1000,
  });
}

async function findTakeoverRecord(token: string) {
  const record = await prisma.verificationToken.findUnique({
    where: { token: hashToken(token) },
  });
  if (
    !record ||
    !record.identifier.startsWith(TAKEOVER_PREFIX) ||
    record.expires.getTime() < Date.now()
  ) {
    return null;
  }
  return { token: record.token, userId: record.identifier.slice(TAKEOVER_PREFIX.length) };
}

export async function getTakeoverToken() {
  return (await cookies()).get(TAKEOVER_COOKIE)?.value ?? null;
}

// Read-only: which user the pending request on this browser is for.
export async function getTakeoverUserId() {
  const token = await getTakeoverToken();
  if (!token) return null;
  return (await findTakeoverRecord(token))?.userId ?? null;
}

// Single use: deleting the row claims it, so a double submit can't sign in twice.
export async function consumeTakeoverToken(token: string) {
  const record = await findTakeoverRecord(token);
  if (!record) return null;
  const claimed = await prisma.verificationToken.deleteMany({ where: { token: record.token } });
  return claimed.count === 1 ? record.userId : null;
}

// Cancel: forget the request on this browser.
export async function clearTakeoverRequest() {
  const store = await cookies();
  const token = store.get(TAKEOVER_COOKIE)?.value;
  if (token) {
    await prisma.verificationToken.deleteMany({
      where: { token: hashToken(token), identifier: { startsWith: TAKEOVER_PREFIX } },
    });
  }
  store.delete(TAKEOVER_COOKIE);
}
