import { beforeEach, describe, expect, it, vi } from "vitest";

import { DEMO_USER_EMAIL } from "@/lib/db/demo-user";
import { prisma } from "@/lib/prisma";
import { CONTINUE_SESSION_PATH, checkOtherDevice, checkToken } from "@/lib/session/auth-callbacks";
import { getOrCreateDeviceId } from "@/lib/session/device";
import { createSession, getActiveSession, validateSession } from "@/lib/session/session-service";
import { createTakeoverRequest } from "@/lib/session/takeover";

vi.mock("next/headers", () => ({
  headers: vi.fn(
    async () =>
      new Headers({
        "x-forwarded-for": "1.2.3.4",
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
      }),
  ),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: vi.fn() } },
}));

vi.mock("@/lib/session/device", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/session/device")>()),
  getOrCreateDeviceId: vi.fn(),
}));

vi.mock("@/lib/session/session-service", () => ({
  createSession: vi.fn(),
  getActiveSession: vi.fn(),
  validateSession: vi.fn(),
}));

vi.mock("@/lib/session/takeover", () => ({ createTakeoverRequest: vi.fn() }));

const USER = { id: "user-1", email: "ada@example.com" };
const OTHER_DEVICE = {
  id: "s-old",
  deviceId: "device-a",
  deviceName: "Safari on macOS",
  lastSeenAt: new Date(),
};

beforeEach(() => {
  vi.mocked(getOrCreateDeviceId).mockResolvedValue("device-b");
});

describe("checkOtherDevice (signIn callback)", () => {
  beforeEach(() => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(USER as never);
  });

  it("signs in directly when no other session is active", async () => {
    vi.mocked(getActiveSession).mockResolvedValue(null);
    expect(await checkOtherDevice(USER.id)).toBe(true);
    expect(createTakeoverRequest).not.toHaveBeenCalled();
  });

  it("signs in directly when the active session is on this same device", async () => {
    vi.mocked(getActiveSession).mockResolvedValue({ ...OTHER_DEVICE, deviceId: "device-b" });
    expect(await checkOtherDevice(USER.id)).toBe(true);
    expect(createTakeoverRequest).not.toHaveBeenCalled();
  });

  it("asks to take over when the account is active on a different device", async () => {
    vi.mocked(getActiveSession).mockResolvedValue(OTHER_DEVICE);
    expect(await checkOtherDevice(USER.id)).toBe(CONTINUE_SESSION_PATH);
    expect(createTakeoverRequest).toHaveBeenCalledWith(USER.id);
  });

  it("never asks for the demo user", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ ...USER, email: DEMO_USER_EMAIL } as never);
    vi.mocked(getActiveSession).mockResolvedValue(OTHER_DEVICE);
    expect(await checkOtherDevice(USER.id)).toBe(true);
    expect(getActiveSession).not.toHaveBeenCalled();
  });

  it("lets new GitHub users (no user row yet) through", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null);
    expect(await checkOtherDevice("12345")).toBe(true);
  });
});

describe("checkToken (jwt callback)", () => {
  const token = { sub: USER.id, email: USER.email, sessionVersion: 2, sessionId: "s-1" };

  beforeEach(() => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ sessionVersion: 2 } as never);
    vi.mocked(validateSession).mockResolvedValue({ valid: true });
  });

  it("starts a device session on sign-in, which revokes the other device", async () => {
    vi.mocked(createSession).mockResolvedValue({ id: "s-new" });
    const result = await checkToken({ sub: USER.id, email: USER.email }, "signIn");

    expect(result).toMatchObject({ sessionId: "s-new", sessionVersion: 2 });
    expect(createSession).toHaveBeenCalledWith({
      userId: USER.id,
      deviceId: "device-b",
      deviceName: "Chrome on Windows",
      ipAddress: "1.2.3.4",
    });
  });

  it("doesn't track sessions for the demo user", async () => {
    const result = await checkToken({ sub: USER.id, email: DEMO_USER_EMAIL }, "signIn");
    expect(result).toMatchObject({ sessionId: undefined });
    expect(createSession).not.toHaveBeenCalled();
  });

  it("keeps a token whose session is still valid", async () => {
    expect(await checkToken(token, undefined)).toEqual(token);
  });

  it("rejects a token whose session was revoked", async () => {
    vi.mocked(validateSession).mockResolvedValue({ valid: false, reason: "replaced" });
    expect(await checkToken(token, undefined)).toBeNull();
  });

  it("rejects tokens issued before single sessions (no session id)", async () => {
    expect(await checkToken({ ...token, sessionId: undefined }, undefined)).toBeNull();
  });

  it("rejects tokens from before the last password change", async () => {
    expect(await checkToken({ ...token, sessionVersion: 1 }, undefined)).toBeNull();
  });

  it("rejects tokens for deleted users", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null);
    expect(await checkToken(token, undefined)).toBeNull();
  });
});
