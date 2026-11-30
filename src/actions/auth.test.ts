import { AuthError, CredentialsSignin } from "next-auth";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  requestPasswordReset,
  resendVerificationEmail,
  resetPassword,
  signInWithCredentials,
  signInWithGitHub,
} from "@/actions/auth";
import { RateLimited, signIn } from "@/auth";
import { sendVerificationLink } from "@/lib/email-verification";
import { RESET_LINK_ERRORS, resetPasswordWithToken, sendPasswordResetLink } from "@/lib/password-reset";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";

vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers({ "x-forwarded-for": "1.2.3.4" })),
}));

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
  return {
    EMAIL_NOT_VERIFIED: "email_not_verified",
    RateLimited,
    signIn: vi.fn(),
    signOut: vi.fn(),
  };
});

vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: vi.fn() } },
}));

vi.mock("@/lib/email-verification", () => ({ sendVerificationLink: vi.fn() }));

vi.mock("@/lib/password-reset", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/password-reset")>()),
  sendPasswordResetLink: vi.fn(),
  resetPasswordWithToken: vi.fn(),
}));

vi.mock("@/lib/rate-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/rate-limit")>()),
  rateLimit: vi.fn(),
}));

const ALLOWED = { success: true, remaining: 1, reset: 0 };
const BLOCKED = { success: false, remaining: 0, reset: Date.now() + 5 * 60_000 };

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

beforeEach(() => {
  vi.mocked(rateLimit).mockResolvedValue(ALLOWED);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("signInWithCredentials", () => {
  const credentials = { email: "Ada@Example.com", password: "password123" };

  it("returns field errors without calling signIn", async () => {
    const result = await signInWithCredentials({ success: false }, form({ email: "", password: "" }));
    expect(result.success).toBe(false);
    expect(result.fieldErrors).toMatchObject({ email: expect.any(String), password: expect.any(String) });
    expect(signIn).not.toHaveBeenCalled();
  });

  it("signs in with the normalized email and a same-site callbackUrl", async () => {
    await signInWithCredentials(
      { success: false },
      form({ ...credentials, callbackUrl: "/items/snippets" }),
    );
    expect(signIn).toHaveBeenCalledWith("credentials", {
      email: "ada@example.com",
      password: "password123",
      redirectTo: "/items/snippets",
    });
  });

  it.each(["https://evil.com", "//evil.com"])("ignores the external callbackUrl %j", async (url) => {
    await signInWithCredentials({ success: false }, form({ ...credentials, callbackUrl: url }));
    expect(signIn).toHaveBeenCalledWith("credentials", expect.objectContaining({ redirectTo: "/dashboard" }));
  });

  it("maps wrong credentials to a generic message", async () => {
    vi.mocked(signIn).mockRejectedValue(new CredentialsSignin());
    await expect(signInWithCredentials({ success: false }, form(credentials))).resolves.toEqual({
      success: false,
      email: "ada@example.com",
      error: "Invalid email or password.",
    });
  });

  it("flags unverified emails", async () => {
    const error = new CredentialsSignin();
    error.code = "email_not_verified";
    vi.mocked(signIn).mockRejectedValue(error);
    const result = await signInWithCredentials({ success: false }, form(credentials));
    expect(result).toMatchObject({ success: false, unverified: true });
  });

  it("shows the rate limit message", async () => {
    vi.mocked(signIn).mockRejectedValue(new RateLimited(Date.now() + 5 * 60_000));
    const result = await signInWithCredentials({ success: false }, form(credentials));
    expect(result.error).toBe("Too many attempts. Please try again in 5 minutes.");
  });

  it("maps other auth errors to a generic error", async () => {
    vi.mocked(signIn).mockRejectedValue(new AuthError("boom"));
    const result = await signInWithCredentials({ success: false }, form(credentials));
    expect(result.error).toBe("Something went wrong. Please try again.");
  });

  it("rethrows non-auth errors such as Next's redirect", async () => {
    const redirect = new Error("NEXT_REDIRECT");
    vi.mocked(signIn).mockRejectedValue(redirect);
    await expect(signInWithCredentials({ success: false }, form(credentials))).rejects.toBe(redirect);
  });
});

describe("signInWithGitHub", () => {
  it("passes a safe callbackUrl", async () => {
    await signInWithGitHub(form({ callbackUrl: "//evil.com" }));
    expect(signIn).toHaveBeenCalledWith("github", { redirectTo: "/dashboard" });
  });
});

describe("resendVerificationEmail", () => {
  const user = { email: "ada@example.com", name: "Ada", password: "hash", emailVerified: null };

  it("rejects an invalid email", async () => {
    const result = await resendVerificationEmail({ success: false }, form({ email: "nope" }));
    expect(result).toEqual({ success: false, error: "Enter a valid email address." });
    expect(rateLimit).not.toHaveBeenCalled();
  });

  it("rate limits by IP and email", async () => {
    vi.mocked(rateLimit).mockResolvedValue(BLOCKED);
    const result = await resendVerificationEmail({ success: false }, form({ email: "ada@example.com" }));
    expect(rateLimit).toHaveBeenCalledWith("resendVerification", "1.2.3.4", "ada@example.com");
    expect(result.success).toBe(false);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it("sends a link to an unverified password account", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(user as never);
    const result = await resendVerificationEmail({ success: false }, form({ email: "ada@example.com" }));
    expect(sendVerificationLink).toHaveBeenCalledWith(user);
    expect(result.success).toBe(true);
  });

  it("returns the same message without sending for unknown or verified accounts", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(null);
    const unknown = await resendVerificationEmail({ success: false }, form({ email: "x@example.com" }));
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({ ...user, emailVerified: new Date() } as never);
    const verified = await resendVerificationEmail({ success: false }, form({ email: "ada@example.com" }));

    expect(sendVerificationLink).not.toHaveBeenCalled();
    expect(unknown).toEqual(verified);
    expect(unknown.success).toBe(true);
  });

  it("returns a generic error when the lookup fails", async () => {
    vi.mocked(prisma.user.findUnique).mockRejectedValue(new Error("db down"));
    const result = await resendVerificationEmail({ success: false }, form({ email: "ada@example.com" }));
    expect(result).toEqual({ success: false, error: "Something went wrong. Please try again." });
  });
});

describe("requestPasswordReset", () => {
  it("rate limits by IP only", async () => {
    vi.mocked(rateLimit).mockResolvedValue(BLOCKED);
    const result = await requestPasswordReset({ success: false }, form({ email: "ada@example.com" }));
    expect(rateLimit).toHaveBeenCalledWith("forgotPassword", "1.2.3.4");
    expect(result.success).toBe(false);
  });

  it("only emails accounts with a password, with the same response either way", async () => {
    const user = { email: "ada@example.com", name: "Ada", password: "hash" };
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(user as never);
    const withPassword = await requestPasswordReset({ success: false }, form({ email: user.email }));
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({ ...user, password: null } as never);
    const githubOnly = await requestPasswordReset({ success: false }, form({ email: user.email }));

    expect(sendPasswordResetLink).toHaveBeenCalledTimes(1);
    expect(sendPasswordResetLink).toHaveBeenCalledWith(user);
    expect(withPassword).toEqual(githubOnly);
  });
});

describe("resetPassword", () => {
  const fields = { token: "token123", password: "newpassword", confirmPassword: "newpassword" };

  it("treats a missing token as an invalid link", async () => {
    const result = await resetPassword({ success: false }, form({ ...fields, token: "" }));
    expect(result).toEqual({ success: false, linkInvalid: true, error: RESET_LINK_ERRORS.invalid });
  });

  it("returns field errors for mismatched passwords", async () => {
    const result = await resetPassword({ success: false }, form({ ...fields, confirmPassword: "other" }));
    expect(result.fieldErrors).toEqual({ confirmPassword: "Passwords do not match" });
    expect(resetPasswordWithToken).not.toHaveBeenCalled();
  });

  it("is rate limited", async () => {
    vi.mocked(rateLimit).mockResolvedValue(BLOCKED);
    const result = await resetPassword({ success: false }, form(fields));
    expect(result.success).toBe(false);
    expect(resetPasswordWithToken).not.toHaveBeenCalled();
  });

  it.each(["expired", "invalid"] as const)("reports a %s link", async (status) => {
    vi.mocked(resetPasswordWithToken).mockResolvedValue(status);
    const result = await resetPassword({ success: false }, form(fields));
    expect(result).toEqual({ success: false, linkInvalid: true, error: RESET_LINK_ERRORS[status] });
  });

  it("redirects to sign-in after a reset", async () => {
    vi.mocked(resetPasswordWithToken).mockResolvedValue("reset");
    await expect(resetPassword({ success: false }, form(fields))).rejects.toThrow(
      "NEXT_REDIRECT /sign-in?reset=1",
    );
    expect(resetPasswordWithToken).toHaveBeenCalledWith("token123", "newpassword");
  });
});
