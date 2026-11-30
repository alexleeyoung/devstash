"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AuthError, CredentialsSignin } from "next-auth";

import { EMAIL_NOT_VERIFIED, RateLimited, auth, signIn, signOut } from "@/auth";
import { sendVerificationLink } from "@/lib/email-verification";
import { getDeviceId } from "@/lib/session/device";
import { revokeDeviceSessions } from "@/lib/session/session-service";
import { getClientIp, getRateLimitMessage, rateLimit } from "@/lib/rate-limit";
import {
  RESET_LINK_ERRORS,
  resetPasswordWithToken,
  sendPasswordResetLink,
  type ResetPasswordResult,
} from "@/lib/password-reset";
import { prisma } from "@/lib/prisma";
import {
  emailOnlySchema,
  getFieldErrors,
  resetPasswordSchema,
  signInSchema,
  type FieldErrors,
} from "@/lib/validations/auth";

export interface SignInState {
  success: boolean;
  error?: string;
  fieldErrors?: FieldErrors;
  email?: string;
  unverified?: boolean;
}

export interface ResendVerificationState {
  success: boolean;
  error?: string;
  message?: string;
}

export interface ForgotPasswordState {
  success: boolean;
  error?: string;
  message?: string;
}

export interface ResetPasswordState {
  success: boolean;
  error?: string;
  fieldErrors?: FieldErrors;
  // The link itself can't be used, so the form should offer a new one.
  linkInvalid?: boolean;
}

const DEFAULT_REDIRECT = "/dashboard";

async function getRequestIp() {
  return getClientIp(await headers());
}

// Only same-site relative paths, so callbackUrl can't send users to another site.
function safeRedirect(value: FormDataEntryValue | null) {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//")
    ? value
    : DEFAULT_REDIRECT;
}

export async function signInWithCredentials(
  _prev: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { success: false, fieldErrors: getFieldErrors(parsed.error) };
  }

  try {
    await signIn("credentials", {
      ...parsed.data,
      redirectTo: safeRedirect(formData.get("callbackUrl")),
    });
  } catch (error) {
    if (error instanceof RateLimited) {
      return { success: false, email: parsed.data.email, error: getRateLimitMessage(error.reset) };
    }
    if (error instanceof CredentialsSignin && error.code === EMAIL_NOT_VERIFIED) {
      return {
        success: false,
        email: parsed.data.email,
        unverified: true,
        error: "Please verify your email before signing in. Check your inbox for the link.",
      };
    }
    if (error instanceof AuthError) {
      return {
        success: false,
        email: parsed.data.email,
        error:
          error.type === "CredentialsSignin"
            ? "Invalid email or password."
            : "Something went wrong. Please try again.",
      };
    }
    // Successful sign-in throws Next's redirect, which must propagate.
    throw error;
  }
  return { success: true };
}

// Same response whether or not the email belongs to an unverified account,
// so this can't be used to discover registered emails.
export async function resendVerificationEmail(
  _prev: ResendVerificationState,
  formData: FormData,
): Promise<ResendVerificationState> {
  const parsed = emailOnlySchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) {
    return { success: false, error: "Enter a valid email address." };
  }

  const limit = await rateLimit("resendVerification", await getRequestIp(), parsed.data.email);
  if (!limit.success) {
    return { success: false, error: getRateLimitMessage(limit.reset) };
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
      select: { email: true, name: true, password: true, emailVerified: true },
    });
    if (user?.password && !user.emailVerified) {
      await sendVerificationLink(user);
    }
  } catch (error) {
    console.error("Resending the verification email failed", error);
    return { success: false, error: "Something went wrong. Please try again." };
  }
  return {
    success: true,
    message:
      "If that account still needs verifying, a new link is on its way. You can request one link per minute.",
  };
}

// Same response whether or not the email has a password account, so this can't
// be used to discover registered emails. GitHub-only users get no email.
export async function requestPasswordReset(
  _prev: ForgotPasswordState,
  formData: FormData,
): Promise<ForgotPasswordState> {
  const parsed = emailOnlySchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) {
    return { success: false, error: "Enter a valid email address." };
  }

  const limit = await rateLimit("forgotPassword", await getRequestIp());
  if (!limit.success) {
    return { success: false, error: getRateLimitMessage(limit.reset) };
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
      select: { email: true, name: true, password: true },
    });
    if (user?.password) {
      await sendPasswordResetLink(user);
    }
  } catch (error) {
    console.error("Requesting a password reset failed", error);
    return { success: false, error: "Something went wrong. Please try again." };
  }
  return {
    success: true,
    message:
      "If an account exists for that email, we sent a link to reset your password. You can request one link per minute.",
  };
}

export async function resetPassword(
  _prev: ResetPasswordState,
  formData: FormData,
): Promise<ResetPasswordState> {
  const parsed = resetPasswordSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    const fieldErrors = getFieldErrors(parsed.error);
    if (fieldErrors.token) {
      return { success: false, linkInvalid: true, error: RESET_LINK_ERRORS.invalid };
    }
    return { success: false, fieldErrors };
  }

  const limit = await rateLimit("resetPassword", await getRequestIp());
  if (!limit.success) {
    return { success: false, error: getRateLimitMessage(limit.reset) };
  }

  let result: ResetPasswordResult;
  try {
    result = await resetPasswordWithToken(parsed.data.token, parsed.data.password);
  } catch (error) {
    console.error("Resetting the password failed", error);
    return { success: false, error: "Something went wrong. Please try again." };
  }
  if (result !== "reset") {
    return { success: false, linkInvalid: true, error: RESET_LINK_ERRORS[result] };
  }
  redirect("/sign-in?reset=1");
}

export async function signInWithGitHub(formData: FormData) {
  await signIn("github", { redirectTo: safeRedirect(formData.get("callbackUrl")) });
}

export async function signOutUser() {
  const session = await auth();
  const deviceId = await getDeviceId();
  if (session?.user?.id && deviceId) {
    try {
      await revokeDeviceSessions(session.user.id, deviceId, "logout");
    } catch (error) {
      // Signing out still clears the cookie; the row just stays open until replaced.
      console.error("Revoking the session on sign-out failed", error);
    }
  }
  await signOut({ redirectTo: "/sign-in" });
}
