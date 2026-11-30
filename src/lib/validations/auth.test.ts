import { describe, expect, it } from "vitest";

import {
  changePasswordSchema,
  deleteAccountSchema,
  emailOnlySchema,
  getFieldErrors,
  registerSchema,
  resetPasswordSchema,
  signInSchema,
} from "@/lib/validations/auth";

const VALID_REGISTER = {
  name: "Ada",
  email: "ada@example.com",
  password: "password123",
  confirmPassword: "password123",
};

function fieldErrorsOf(result: { success: boolean; error?: Parameters<typeof getFieldErrors>[0] }) {
  if (result.success || !result.error) throw new Error("expected validation to fail");
  return getFieldErrors(result.error);
}

describe("emailOnlySchema", () => {
  it("trims and lowercases the email", () => {
    expect(emailOnlySchema.parse({ email: "  Ada@Example.COM " })).toEqual({
      email: "ada@example.com",
    });
  });

  it("rejects an invalid email", () => {
    expect(fieldErrorsOf(emailOnlySchema.safeParse({ email: "not-an-email" }))).toEqual({
      email: "Enter a valid email address",
    });
  });

  it("rejects emails longer than 254 characters", () => {
    const email = `${"a".repeat(250)}@example.com`;
    expect(fieldErrorsOf(emailOnlySchema.safeParse({ email })).email).toBe(
      "Email must be at most 254 characters",
    );
  });
});

describe("signInSchema", () => {
  it("accepts an email and any non-empty password", () => {
    expect(signInSchema.safeParse({ email: "a@b.co", password: "x" }).success).toBe(true);
  });

  it("requires a password", () => {
    expect(fieldErrorsOf(signInSchema.safeParse({ email: "a@b.co", password: "" }))).toEqual({
      password: "Password is required",
    });
  });

  it("rejects passwords over 72 characters", () => {
    const result = signInSchema.safeParse({ email: "a@b.co", password: "x".repeat(73) });
    expect(fieldErrorsOf(result).password).toBe("Password must be at most 72 characters");
  });
});

describe("registerSchema", () => {
  it("accepts valid input and trims the name", () => {
    expect(registerSchema.parse({ ...VALID_REGISTER, name: "  Ada  " }).name).toBe("Ada");
  });

  it("requires a name", () => {
    expect(fieldErrorsOf(registerSchema.safeParse({ ...VALID_REGISTER, name: "   " })).name).toBe(
      "Name is required",
    );
  });

  it("requires at least 8 characters", () => {
    const result = registerSchema.safeParse({
      ...VALID_REGISTER,
      password: "short",
      confirmPassword: "short",
    });
    expect(fieldErrorsOf(result).password).toBe("Password must be at least 8 characters");
  });

  it("reports mismatched passwords on confirmPassword", () => {
    const result = registerSchema.safeParse({ ...VALID_REGISTER, confirmPassword: "different1" });
    expect(fieldErrorsOf(result)).toEqual({ confirmPassword: "Passwords do not match" });
  });
});

describe("changePasswordSchema", () => {
  it("requires the current password", () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: "",
      password: "newpassword",
      confirmPassword: "newpassword",
    });
    expect(fieldErrorsOf(result)).toEqual({ currentPassword: "Current password is required" });
  });
});

describe("resetPasswordSchema", () => {
  it("rejects an empty or overlong token", () => {
    const base = { password: "newpassword", confirmPassword: "newpassword" };
    expect(fieldErrorsOf(resetPasswordSchema.safeParse({ ...base, token: "" })).token).toBe(
      "This reset link is invalid",
    );
    expect(
      fieldErrorsOf(resetPasswordSchema.safeParse({ ...base, token: "t".repeat(129) })).token,
    ).toBe("This reset link is invalid");
  });
});

describe("deleteAccountSchema", () => {
  it("accepts the confirmation word, ignoring surrounding spaces", () => {
    expect(deleteAccountSchema.safeParse({ confirmation: " delete " }).success).toBe(true);
  });

  it.each(["", "Delete", "remove"])("rejects %j", (confirmation) => {
    expect(deleteAccountSchema.safeParse({ confirmation }).success).toBe(false);
  });
});

describe("getFieldErrors", () => {
  it("keeps only the first message per field", () => {
    const result = registerSchema.safeParse({
      name: "",
      email: "bad",
      password: "",
      confirmPassword: "x",
    });
    const errors = fieldErrorsOf(result);
    expect(errors.password).toBe("Password must be at least 8 characters");
    expect(Object.keys(errors).sort()).toEqual(["confirmPassword", "email", "name", "password"]);
  });
});
