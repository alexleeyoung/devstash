"use server";

import bcrypt from "bcryptjs";

import { auth, signOut, unstable_update } from "@/auth";
import { DEMO_USER_EMAIL } from "@/lib/db/demo-user";
import { prisma } from "@/lib/prisma";
import { PASSWORD_RESET_PREFIX } from "@/lib/tokens";
import {
  changePasswordSchema,
  DELETE_CONFIRMATION,
  deleteAccountSchema,
  getFieldErrors,
  type FieldErrors,
} from "@/lib/validations/auth";

export interface ChangePasswordState {
  success: boolean;
  error?: string;
  fieldErrors?: FieldErrors;
  message?: string;
}

export interface DeleteAccountState {
  success: boolean;
  error?: string;
}

const GENERIC_ERROR = "Something went wrong. Please try again.";

export async function changePassword(
  _prev: ChangePasswordState,
  formData: FormData,
): Promise<ChangePasswordState> {
  const session = await auth();
  if (!session?.user?.id) {
    return { success: false, error: "You need to be signed in." };
  }

  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return { success: false, fieldErrors: getFieldErrors(parsed.error) };
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { email: true, password: true },
    });
    // GitHub-only users have no password to change.
    if (!user?.password) {
      return { success: false, error: "This account doesn't use a password." };
    }

    const valid = await bcrypt.compare(
      parsed.data.currentPassword,
      user.password,
    );
    if (!valid) {
      return {
        success: false,
        fieldErrors: { currentPassword: "Current password is incorrect" },
      };
    }

    const hash = await bcrypt.hash(parsed.data.password, 12);
    // Bumping sessionVersion signs out every other session. Pending reset links
    // would otherwise still be able to override the new password.
    await prisma.$transaction([
      prisma.user.update({
        where: { id: session.user.id },
        data: { password: hash, sessionVersion: { increment: 1 } },
      }),
      prisma.verificationToken.deleteMany({
        where: { identifier: `${PASSWORD_RESET_PREFIX}${user.email}` },
      }),
    ]);
    // Re-issues this session's JWT with the new version so it stays signed in.
    await unstable_update({});
  } catch (error) {
    console.error("Changing the password failed", error);
    return { success: false, error: GENERIC_ERROR };
  }
  return {
    success: true,
    message: "Password updated. Other sessions were signed out.",
  };
}

// Deletes the user (items, collections and accounts cascade) plus their
// verification and reset tokens, then signs out.
export async function deleteAccount(
  confirmation: string,
): Promise<DeleteAccountState> {
  const session = await auth();
  if (!session?.user?.id) {
    return { success: false, error: "You need to be signed in." };
  }
  if (!deleteAccountSchema.safeParse({ confirmation }).success) {
    return {
      success: false,
      error: `Type "${DELETE_CONFIRMATION}" to confirm.`,
    };
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { email: true },
    });
    // The demo account's credentials are shared, so nobody may delete it.
    if (user?.email === DEMO_USER_EMAIL) {
      return { success: false, error: "The demo account can't be deleted." };
    }
    if (user) {
      await prisma.$transaction([
        prisma.verificationToken.deleteMany({
          where: {
            identifier: {
              in: [user.email, `${PASSWORD_RESET_PREFIX}${user.email}`],
            },
          },
        }),
        prisma.user.delete({ where: { id: session.user.id } }),
      ]);
    }
  } catch (error) {
    console.error("Deleting the account failed", error);
    return { success: false, error: GENERIC_ERROR };
  }

  // Throws Next's redirect, so it stays outside the try/catch.
  await signOut({ redirectTo: "/sign-in" });
  return { success: true };
}
