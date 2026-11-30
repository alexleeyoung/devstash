import { AuthError } from "next-auth";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { cancelTakeover, confirmTakeover, endRevokedSession } from "@/actions/session";
import { RateLimited, signIn, signOut } from "@/auth";
import { clearTakeoverRequest, getTakeoverToken } from "@/lib/session/takeover";

const cookieStore = { delete: vi.fn() };

vi.mock("next/headers", () => ({ cookies: vi.fn(async () => cookieStore) }));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  }),
}));

vi.mock("@/auth", async () => {
  const { CredentialsSignin } = await import("next-auth");
  class RateLimited extends CredentialsSignin {
    code = "rate_limited";
    constructor(public readonly reset: number) {
      super();
    }
  }
  return { RateLimited, TAKEOVER_PROVIDER: "takeover", signIn: vi.fn(), signOut: vi.fn() };
});

vi.mock("@/lib/session/takeover", () => ({
  TAKEOVER_COOKIE: "pending_takeover",
  clearTakeoverRequest: vi.fn(),
  getTakeoverToken: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(getTakeoverToken).mockResolvedValue("raw-token");
});

describe("confirmTakeover", () => {
  it("fails without a pending request", async () => {
    vi.mocked(getTakeoverToken).mockResolvedValue(null);
    const result = await confirmTakeover();
    expect(result.success).toBe(false);
    expect(signIn).not.toHaveBeenCalled();
  });

  it("signs in with the takeover token and lets the redirect through", async () => {
    vi.mocked(signIn).mockRejectedValue(new Error("NEXT_REDIRECT /dashboard"));
    await expect(confirmTakeover()).rejects.toThrow("NEXT_REDIRECT /dashboard");
    expect(signIn).toHaveBeenCalledWith("takeover", { token: "raw-token", redirectTo: "/dashboard" });
    expect(cookieStore.delete).toHaveBeenCalledWith("pending_takeover");
  });

  it("keeps the request when rate limited", async () => {
    vi.mocked(signIn).mockRejectedValue(new RateLimited(Date.now() + 60_000));
    const result = await confirmTakeover();
    expect(result).toEqual({ success: false, error: expect.stringContaining("Too many attempts") });
    expect(cookieStore.delete).not.toHaveBeenCalled();
  });

  it("reports an expired request when the token is no longer valid", async () => {
    vi.mocked(signIn).mockRejectedValue(new AuthError("CredentialsSignin"));
    const result = await confirmTakeover();
    expect(result).toEqual({ success: false, error: expect.stringContaining("expired") });
    expect(cookieStore.delete).toHaveBeenCalledWith("pending_takeover");
  });
});

describe("cancelTakeover", () => {
  it("forgets the request and goes back to sign-in", async () => {
    await expect(cancelTakeover()).rejects.toThrow("NEXT_REDIRECT /sign-in");
    expect(clearTakeoverRequest).toHaveBeenCalled();
    expect(signIn).not.toHaveBeenCalled();
  });
});

describe("endRevokedSession", () => {
  it("explains a replaced session on the sign-in page", async () => {
    await endRevokedSession("replaced");
    expect(signOut).toHaveBeenCalledWith({ redirectTo: "/sign-in?reason=replaced" });
  });

  it("ignores unknown reasons", async () => {
    await endRevokedSession("<script>");
    expect(signOut).toHaveBeenCalledWith({ redirectTo: "/sign-in" });
  });
});
