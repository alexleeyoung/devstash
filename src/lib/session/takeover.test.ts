import { describe, expect, it, vi } from "vitest";

import { prisma } from "@/lib/prisma";
import { consumeTakeoverToken } from "@/lib/session/takeover";
import { PASSWORD_RESET_PREFIX, TAKEOVER_PREFIX } from "@/lib/tokens";

vi.mock("next/headers", () => ({ cookies: vi.fn() }));

vi.mock("@/lib/prisma", () => ({
  prisma: { verificationToken: { findUnique: vi.fn(), deleteMany: vi.fn() } },
}));

function record(identifier: string, expiresInMs: number) {
  return { identifier, token: "hashed", expires: new Date(Date.now() + expiresInMs) };
}

describe("consumeTakeoverToken", () => {
  it("returns the user and claims the token once", async () => {
    vi.mocked(prisma.verificationToken.findUnique).mockResolvedValue(
      record(`${TAKEOVER_PREFIX}user-1`, 60_000),
    );
    vi.mocked(prisma.verificationToken.deleteMany).mockResolvedValue({ count: 1 });
    expect(await consumeTakeoverToken("raw")).toBe("user-1");
    expect(prisma.verificationToken.deleteMany).toHaveBeenCalledWith({ where: { token: "hashed" } });
  });

  it("fails when another request already claimed it", async () => {
    vi.mocked(prisma.verificationToken.findUnique).mockResolvedValue(
      record(`${TAKEOVER_PREFIX}user-1`, 60_000),
    );
    vi.mocked(prisma.verificationToken.deleteMany).mockResolvedValue({ count: 0 });
    expect(await consumeTakeoverToken("raw")).toBeNull();
  });

  it("rejects expired tokens", async () => {
    vi.mocked(prisma.verificationToken.findUnique).mockResolvedValue(
      record(`${TAKEOVER_PREFIX}user-1`, -1),
    );
    expect(await consumeTakeoverToken("raw")).toBeNull();
    expect(prisma.verificationToken.deleteMany).not.toHaveBeenCalled();
  });

  it("rejects tokens from other flows", async () => {
    vi.mocked(prisma.verificationToken.findUnique).mockResolvedValue(
      record(`${PASSWORD_RESET_PREFIX}ada@example.com`, 60_000),
    );
    expect(await consumeTakeoverToken("raw")).toBeNull();
  });
});
