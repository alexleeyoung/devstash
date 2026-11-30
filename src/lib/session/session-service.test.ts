import { beforeEach, describe, expect, it, vi } from "vitest";

import { prisma } from "@/lib/prisma";
import {
  ACTIVE_WINDOW_MS,
  TOUCH_INTERVAL_MS,
  createSession,
  getActiveSession,
  getDeviceRevokedReason,
  isRecentlySeen,
  revokeDeviceSessions,
  validateSession,
} from "@/lib/session/session-service";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: vi.fn(),
    userSession: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      updateMany: vi.fn(),
    },
  },
}));

const NOW = new Date("2026-11-30T12:00:00Z");

describe("isRecentlySeen", () => {
  it("is true inside the active window and false after it", () => {
    expect(isRecentlySeen(new Date(NOW.getTime() - ACTIVE_WINDOW_MS), NOW)).toBe(true);
    expect(isRecentlySeen(new Date(NOW.getTime() - ACTIVE_WINDOW_MS - 1), NOW)).toBe(false);
  });
});

describe("getActiveSession", () => {
  it("only looks at open sessions seen within the active window", async () => {
    vi.mocked(prisma.userSession.findFirst).mockResolvedValue(null);
    await getActiveSession("user-1", NOW);
    expect(prisma.userSession.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: "user-1",
          revokedAt: null,
          lastSeenAt: { gte: new Date(NOW.getTime() - ACTIVE_WINDOW_MS) },
        },
      }),
    );
  });
});

describe("createSession", () => {
  const tx = {
    $executeRaw: vi.fn(),
    userSession: { updateMany: vi.fn(), create: vi.fn() },
  };

  beforeEach(() => {
    tx.userSession.create.mockResolvedValue({ id: "new-session" });
    vi.mocked(prisma.$transaction).mockImplementation(((run: (client: typeof tx) => unknown) =>
      run(tx)) as never);
  });

  it("locks the user, revokes other sessions and creates the new one in one transaction", async () => {
    const result = await createSession({
      userId: "user-1",
      deviceId: "device-b",
      deviceName: "Firefox on Linux",
      ipAddress: "1.2.3.4",
    });

    expect(result).toEqual({ id: "new-session" });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
    expect(tx.userSession.updateMany).toHaveBeenCalledWith({
      where: { userId: "user-1", revokedAt: null, deviceId: { not: "device-b" } },
      data: { revokedAt: expect.any(Date), revokedReason: "replaced" },
    });
    expect(tx.userSession.updateMany).toHaveBeenCalledWith({
      where: { userId: "user-1", revokedAt: null, deviceId: "device-b" },
      data: { revokedAt: expect.any(Date), revokedReason: "expired" },
    });
    expect(tx.userSession.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ userId: "user-1", deviceId: "device-b", ipAddress: "1.2.3.4" }),
      }),
    );
  });
});

describe("validateSession", () => {
  it("is invalid without a reason when the session doesn't exist", async () => {
    vi.mocked(prisma.userSession.findUnique).mockResolvedValue(null);
    expect(await validateSession("missing")).toEqual({ valid: false, reason: null });
  });

  it("is invalid with the revoke reason once revoked", async () => {
    vi.mocked(prisma.userSession.findUnique).mockResolvedValue({
      revokedAt: new Date(),
      revokedReason: "replaced",
      lastSeenAt: new Date(),
    } as never);
    expect(await validateSession("s1")).toEqual({ valid: false, reason: "replaced" });
    expect(prisma.userSession.updateMany).not.toHaveBeenCalled();
  });

  it("is valid without writing when seen recently", async () => {
    vi.mocked(prisma.userSession.findUnique).mockResolvedValue({
      revokedAt: null,
      revokedReason: null,
      lastSeenAt: new Date(),
    } as never);
    expect(await validateSession("s1")).toEqual({ valid: true });
    expect(prisma.userSession.updateMany).not.toHaveBeenCalled();
  });

  it("refreshes lastSeenAt once the touch interval has passed", async () => {
    vi.mocked(prisma.userSession.findUnique).mockResolvedValue({
      revokedAt: null,
      revokedReason: null,
      lastSeenAt: new Date(Date.now() - TOUCH_INTERVAL_MS),
    } as never);
    expect(await validateSession("s1")).toEqual({ valid: true });
    expect(prisma.userSession.updateMany).toHaveBeenCalledWith({
      where: { id: "s1", revokedAt: null },
      data: { lastSeenAt: expect.any(Date) },
    });
  });
});

describe("revokeDeviceSessions", () => {
  it("revokes only this device's open sessions for the user", async () => {
    await revokeDeviceSessions("user-1", "device-a", "logout");
    expect(prisma.userSession.updateMany).toHaveBeenCalledWith({
      where: { userId: "user-1", deviceId: "device-a", revokedAt: null },
      data: { revokedAt: expect.any(Date), revokedReason: "logout" },
    });
  });
});

describe("getDeviceRevokedReason", () => {
  it("returns the reason of the device's latest session", async () => {
    vi.mocked(prisma.userSession.findFirst).mockResolvedValue({ revokedReason: "replaced" } as never);
    expect(await getDeviceRevokedReason("device-a")).toBe("replaced");
  });

  it("returns null when the device has no sessions", async () => {
    vi.mocked(prisma.userSession.findFirst).mockResolvedValue(null);
    expect(await getDeviceRevokedReason("device-a")).toBeNull();
  });
});
