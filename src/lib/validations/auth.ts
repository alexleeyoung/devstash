import { z } from "zod";

// 254 characters is the longest address SMTP allows.
const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "Email must be at most 254 characters")
  .pipe(z.email("Enter a valid email address"));

// bcrypt ignores bytes past 72, so no password field accepts more.
const PASSWORD_MAX = 72;
const PASSWORD_MAX_MESSAGE = `Password must be at most ${PASSWORD_MAX} characters`;
const passwordInputSchema = z.string().max(PASSWORD_MAX, PASSWORD_MAX_MESSAGE);

export type FieldErrors = Partial<Record<string, string>>;

// First error message per top-level field, for showing under each input.
export function getFieldErrors(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !errors[field]) {
      errors[field] = issue.message;
    }
  }
  return errors;
}

export const emailOnlySchema = z.object({ email: emailSchema });

// Token from the pending_takeover cookie, handed to the takeover provider.
export const takeoverTokenSchema = z.object({ token: z.string().min(1).max(128) });

export const signInSchema = z.object({
  email: emailSchema,
  password: passwordInputSchema.min(1, "Password is required"),
});

const newPasswordSchema = passwordInputSchema.min(8, "Password must be at least 8 characters");

const passwordsMatch = {
  check: (data: { password: string; confirmPassword: string }) =>
    data.password === data.confirmPassword,
  params: { message: "Passwords do not match", path: ["confirmPassword"] },
};

export const registerSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(100),
    email: emailSchema,
    password: newPasswordSchema,
    confirmPassword: passwordInputSchema,
  })
  .refine(passwordsMatch.check, passwordsMatch.params);

export const changePasswordSchema = z
  .object({
    currentPassword: passwordInputSchema.min(1, "Current password is required"),
    password: newPasswordSchema,
    confirmPassword: passwordInputSchema,
  })
  .refine(passwordsMatch.check, passwordsMatch.params);

export const resetPasswordSchema = z
  .object({
    // Tokens are 43 characters (32 random bytes, base64url).
    token: z.string().min(1, "This reset link is invalid").max(128, "This reset link is invalid"),
    password: newPasswordSchema,
    confirmPassword: passwordInputSchema,
  })
  .refine(passwordsMatch.check, passwordsMatch.params);

// Word the user must type to confirm deleting their account.
export const DELETE_CONFIRMATION = "delete";

export const deleteAccountSchema = z.object({
  confirmation: z.string().trim().max(32).pipe(z.literal(DELETE_CONFIRMATION)),
});
