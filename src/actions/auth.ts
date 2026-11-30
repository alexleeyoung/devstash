"use server";

import { AuthError, CredentialsSignin } from "next-auth";

import { EMAIL_NOT_VERIFIED, signIn, signOut } from "@/auth";
import { sendVerificationLink } from "@/lib/email-verification";
import { prisma } from "@/lib/prisma";
import {
  emailOnlySchema,
  getFieldErrors,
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

const DEFAULT_REDIRECT = "/dashboard";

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

export async function signInWithGitHub(formData: FormData) {
  await signIn("github", { redirectTo: safeRedirect(formData.get("callbackUrl")) });
}

export async function signOutUser() {
  await signOut({ redirectTo: "/sign-in" });
}
