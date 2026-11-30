"use server";

import bcrypt from "bcryptjs";

import { auth, signOut } from "@/auth";
import { prisma } from "@/lib/prisma";
import { PASSWORD_RESET_PREFIX } from "@/lib/tokens";
import {
  changePasswordSchema,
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

    const valid = await bcrypt.compare(parsed.data.currentPassword, user.password);
    if (!valid) {
      return {
        success: false,
        fieldErrors: { currentPassword: "Current password is incorrect" },
      };
    }

    const hash = await bcrypt.hash(parsed.data.password, 12);
    // Pending reset links would otherwise still be able to override the new password.
    await prisma.$transaction([
      prisma.user.update({ where: { id: session.user.id }, data: { password: hash } }),
      prisma.verificationToken.deleteMany({
        where: { identifier: `${PASSWORD_RESET_PREFIX}${user.email}` },
      }),
    ]);
  } catch (error) {
    console.error("Changing the password failed", error);
    return { success: false, error: GENERIC_ERROR };
  }
  return { success: true, message: "Password updated." };
}

// Deletes the user (items, collections and accounts cascade) plus their
// verification and reset tokens, then signs out.
export async function deleteAccount(): Promise<DeleteAccountState> {
  const session = await auth();
  if (!session?.user?.id) {
    return { success: false, error: "You need to be signed in." };
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { email: true },
    });
    if (user) {
      await prisma.$transaction([
        prisma.verificationToken.deleteMany({
          where: {
            identifier: { in: [user.email, `${PASSWORD_RESET_PREFIX}${user.email}`] },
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
