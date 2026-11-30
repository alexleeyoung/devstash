import type { JWT } from "next-auth/jwt";
import { headers } from "next/headers";

import { DEMO_USER_EMAIL } from "@/lib/db/demo-user";
import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/rate-limit";
import { formatDeviceName, getOrCreateDeviceId } from "@/lib/session/device";
import { createSession, getActiveSession, validateSession } from "@/lib/session/session-service";
import { createTakeoverRequest } from "@/lib/session/takeover";

export const CONTINUE_SESSION_PATH = "/continue-session";

// The demo account's credentials are shared, so it may be used on many devices.
export function isSingleSessionUser(email: string | null | undefined) {
  return email !== DEMO_USER_EMAIL;
}

// Records this sign-in for the current browser and revokes the user's other sessions.
async function startSession(userId: string) {
  const requestHeaders = await headers();
  const ip = getClientIp(requestHeaders);
  const session = await createSession({
    userId,
    deviceId: await getOrCreateDeviceId(),
    deviceName: formatDeviceName(requestHeaders.get("user-agent")),
    ipAddress: ip === "unknown" ? null : ip,
  });
  return session.id;
}

// signIn callback: returns a redirect to the "continue here?" page when the
// account is in use on another device. No session is created then; the takeover
// provider finishes the sign-in once the user confirms.
export async function checkOtherDevice(userId: string | undefined): Promise<true | string> {
  if (!userId) return true;
  // New GitHub users have no row yet (their id is GitHub's), so nothing to check.
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true },
  });
  if (!user || !isSingleSessionUser(user.email)) return true;

  const active = await getActiveSession(user.id);
  if (!active || active.deviceId === (await getOrCreateDeviceId())) return true;

  await createTakeoverRequest(user.id);
  return CONTINUE_SESSION_PATH;
}

// jwt callback: rejects tokens issued before the last password change, for
// deleted users, or whose device session was revoked (signed in elsewhere,
// signed out). On sign-in it starts the device session.
export async function checkToken(token: JWT, trigger: string | undefined): Promise<JWT | null> {
  if (!token.sub) return token;
  const singleSession = isSingleSessionUser(token.email);
  const [user, session] = await Promise.all([
    prisma.user.findUnique({ where: { id: token.sub }, select: { sessionVersion: true } }),
    singleSession && token.sessionId ? validateSession(token.sessionId) : null,
  ]);
  if (!user) return null;

  if (trigger === "signIn" || trigger === "signUp") {
    const sessionId = singleSession ? await startSession(token.sub) : undefined;
    return { ...token, sessionVersion: user.sessionVersion, sessionId };
  }
  if (trigger === "update") {
    return { ...token, sessionVersion: user.sessionVersion };
  }
  // Tokens issued before the version check existed have no version and count as 0.
  if ((token.sessionVersion ?? 0) !== user.sessionVersion) return null;
  // Tokens from before single sessions have no session id and must sign in again.
  if (singleSession && !session?.valid) return null;
  return token;
}
