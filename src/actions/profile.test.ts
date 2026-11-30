import bcrypt from "bcryptjs";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { changePassword, deleteAccount } from "@/actions/profile";
import { auth, signOut, unstable_update } from "@/auth";
import { prisma } from "@/lib/prisma";

vi.mock("@/auth", () => ({
  auth: vi.fn(),
  signOut: vi.fn(),
  unstable_update: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: vi.fn(), update: vi.fn(), delete: vi.fn() },
    verificationToken: { deleteMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));

vi.mock("bcryptjs", () => ({
  default: { compare: vi.fn(), hash: vi.fn() },
}));

const SESSION = { user: { id: "user-1" }, expires: "" };

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

beforeEach(() => {
  vi.mocked(auth).mockResolvedValue(SESSION as never);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("changePassword", () => {
  const fields = {
    currentPassword: "oldpassword",
    password: "newpassword",
    confirmPassword: "newpassword",
  };

  beforeEach(() => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      email: "ada@example.com",
      password: "old-hash",
    } as never);
    vi.mocked(bcrypt.compare).mockResolvedValue(true as never);
    vi.mocked(bcrypt.hash).mockResolvedValue("new-hash" as never);
  });

  it("requires a session", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    const result = await changePassword({ success: false }, form(fields));
    expect(result).toEqual({ success: false, error: "You need to be signed in." });
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it("returns field errors for invalid input", async () => {
    const result = await changePassword(
      { success: false },
      form({ ...fields, password: "short", confirmPassword: "short" }),
    );
    expect(result.fieldErrors).toEqual({ password: "Password must be at least 8 characters" });
  });

  it("rejects accounts without a password", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ email: "a@b.co", password: null } as never);
    const result = await changePassword({ success: false }, form(fields));
    expect(result).toEqual({ success: false, error: "This account doesn't use a password." });
  });

  it("reports a wrong current password on its field", async () => {
    vi.mocked(bcrypt.compare).mockResolvedValue(false as never);
    const result = await changePassword({ success: false }, form(fields));
    expect(result).toEqual({
      success: false,
      fieldErrors: { currentPassword: "Current password is incorrect" },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("updates the hash, bumps sessionVersion, clears reset tokens and refreshes the session", async () => {
    const result = await changePassword({ success: false }, form(fields));

    expect(bcrypt.hash).toHaveBeenCalledWith("newpassword", 12);
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { password: "new-hash", sessionVersion: { increment: 1 } },
    });
    expect(prisma.verificationToken.deleteMany).toHaveBeenCalledWith({
      where: { identifier: "reset:ada@example.com" },
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(unstable_update).toHaveBeenCalledWith({});
    expect(result).toEqual({
      success: true,
      message: "Password updated. Other sessions were signed out.",
    });
  });

  it("returns a generic error when the update fails", async () => {
    vi.mocked(prisma.$transaction).mockRejectedValue(new Error("db down"));
    const result = await changePassword({ success: false }, form(fields));
    expect(result).toEqual({ success: false, error: "Something went wrong. Please try again." });
    expect(unstable_update).not.toHaveBeenCalled();
  });
});

describe("deleteAccount", () => {
  it("requires a session", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    expect(await deleteAccount("delete")).toEqual({
      success: false,
      error: "You need to be signed in.",
    });
  });

  it("requires the confirmation word", async () => {
    expect(await deleteAccount("yes")).toEqual({
      success: false,
      error: 'Type "delete" to confirm.',
    });
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it("refuses to delete the demo account", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ email: "demo@devstash.io" } as never);
    expect(await deleteAccount("delete")).toEqual({
      success: false,
      error: "The demo account can't be deleted.",
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(signOut).not.toHaveBeenCalled();
  });

  it("deletes the user and their tokens, then signs out", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ email: "ada@example.com" } as never);
    const result = await deleteAccount("delete");

    expect(prisma.verificationToken.deleteMany).toHaveBeenCalledWith({
      where: { identifier: { in: ["ada@example.com", "reset:ada@example.com"] } },
    });
    expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: "user-1" } });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(signOut).toHaveBeenCalledWith({ redirectTo: "/sign-in" });
    expect(result).toEqual({ success: true });
  });

  it("does not sign out when the delete fails", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ email: "ada@example.com" } as never);
    vi.mocked(prisma.$transaction).mockRejectedValue(new Error("db down"));
    expect(await deleteAccount("delete")).toEqual({
      success: false,
      error: "Something went wrong. Please try again.",
    });
    expect(signOut).not.toHaveBeenCalled();
  });
});
