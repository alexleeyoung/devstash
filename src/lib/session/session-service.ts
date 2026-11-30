import type { SessionRevokedReason } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

// A session counts as "in use" only if it was seen this recently, so a browser
// closed without signing out doesn't block other devices forever.
export const ACTIVE_WINDOW_MS = 2 * 60 * 1000;
// lastSeenAt is written at most this often, so polling and every auth() call
// don't each write to the database.
export const TOUCH_INTERVAL_MS = 60 * 1000;

export type SessionValidation =
  | { valid: true }
  | { valid: false; reason: SessionRevokedReason | null };

interface NewSession {
  userId: string;
  deviceId: string;
  deviceName: string;
  ipAddress: string | null;
}

export function isRecentlySeen(lastSeenAt: Date, now = new Date()) {
  return now.getTime() - lastSeenAt.getTime() <= ACTIVE_WINDOW_MS;
}

// The session in use on some device: not revoked and seen within the active window.
export function getActiveSession(userId: string, now = new Date()) {
  return prisma.userSession.findFirst({
    where: {
      userId,
      revokedAt: null,
      lastSeenAt: { gte: new Date(now.getTime() - ACTIVE_WINDOW_MS) },
    },
    orderBy: { lastSeenAt: "desc" },
    select: { id: true, deviceId: true, deviceName: true, lastSeenAt: true },
  });
}

// Revokes every other open session and creates the new one in one transaction.
// The user row is locked first, so two sign-ins at the same moment run one
// after the other and only the last one stays active.
export function createSession({ userId, deviceId, deviceName, ipAddress }: NewSession) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT 1 FROM "users" WHERE "id" = ${userId} FOR UPDATE`;
    const now = new Date();
    // Other devices are told their account was opened elsewhere.
    await tx.userSession.updateMany({
      where: { userId, revokedAt: null, deviceId: { not: deviceId } },
      data: { revokedAt: now, revokedReason: "replaced" },
    });
    // Older sessions from this same browser are simply superseded.
    await tx.userSession.updateMany({
      where: { userId, revokedAt: null, deviceId },
      data: { revokedAt: now, revokedReason: "expired" },
    });
    return tx.userSession.create({
      data: { userId, deviceId, deviceName, ipAddress, createdAt: now, lastSeenAt: now },
      select: { id: true },
    });
  });
}

// Used on sign-out: the device cookie identifies which of the user's sessions end.
export function revokeDeviceSessions(
  userId: string,
  deviceId: string,
  reason: SessionRevokedReason,
) {
  return prisma.userSession.updateMany({
    where: { userId, deviceId, revokedAt: null },
    data: { revokedAt: new Date(), revokedReason: reason },
  });
}

export function touchSession(sessionId: string) {
  return prisma.userSession.updateMany({
    where: { id: sessionId, revokedAt: null },
    data: { lastSeenAt: new Date() },
  });
}

// Valid until revoked; also refreshes lastSeenAt (throttled).
export async function validateSession(sessionId: string): Promise<SessionValidation> {
  const session = await prisma.userSession.findUnique({
    where: { id: sessionId },
    select: { revokedAt: true, revokedReason: true, lastSeenAt: true },
  });
  if (!session) {
    return { valid: false, reason: null };
  }
  if (session.revokedAt) {
    return { valid: false, reason: session.revokedReason };
  }
  if (Date.now() - session.lastSeenAt.getTime() >= TOUCH_INTERVAL_MS) {
    await touchSession(sessionId);
  }
  return { valid: true };
}

// Why this browser's latest session ended, for the "opened on another device"
// message after auth() has already rejected the token.
export async function getDeviceRevokedReason(deviceId: string) {
  const latest = await prisma.userSession.findFirst({
    where: { deviceId },
    orderBy: { createdAt: "desc" },
    select: { revokedReason: true },
  });
  return latest?.revokedReason ?? null;
}
