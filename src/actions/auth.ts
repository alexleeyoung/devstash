"use server";

import { AuthError } from "next-auth";

import { signIn, signOut } from "@/auth";
import { getFieldErrors, signInSchema, type FieldErrors } from "@/lib/validations/auth";

export interface SignInState {
  success: boolean;
  error?: string;
  fieldErrors?: FieldErrors;
  email?: string;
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

export async function signInWithGitHub(formData: FormData) {
  await signIn("github", { redirectTo: safeRedirect(formData.get("callbackUrl")) });
}

export async function signOutUser() {
  await signOut({ redirectTo: "/sign-in" });
}
