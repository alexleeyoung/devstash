"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { z } from "zod";

import { RateLimited, TAKEOVER_PROVIDER, signIn, signOut } from "@/auth";
import { getRateLimitMessage } from "@/lib/rate-limit";
import { TAKEOVER_COOKIE, clearTakeoverRequest, getTakeoverToken } from "@/lib/session/takeover";

export interface TakeoverState {
  success: boolean;
  error?: string;
}

const TAKEOVER_EXPIRED = "This sign-in request expired. Please sign in again.";

const endReasonSchema = z.enum(["replaced", "logout", "expired"]).nullable();

// "Yes, continue here": signs in with the pending token from the httpOnly cookie.
// The takeover sign-in revokes the other device's session (reason "replaced").
export async function confirmTakeover(): Promise<TakeoverState> {
  const token = await getTakeoverToken();
  if (!token) {
    return { success: false, error: TAKEOVER_EXPIRED };
  }

  try {
    await signIn(TAKEOVER_PROVIDER, { token, redirectTo: "/dashboard" });
  } catch (error) {
    if (error instanceof RateLimited) {
      // Keep the cookie so the user can try again once the limit resets.
      return { success: false, error: getRateLimitMessage(error.reset) };
    }
    (await cookies()).delete(TAKEOVER_COOKIE);
    if (error instanceof AuthError) {
      return { success: false, error: TAKEOVER_EXPIRED };
    }
    // Successful sign-in throws Next's redirect, which must propagate.
    throw error;
  }
  return { success: true };
}

// "Cancel": forget the pending sign-in; the other device stays signed in.
export async function cancelTakeover() {
  await clearTakeoverRequest();
  redirect("/sign-in");
}

// Called by the session watcher once the server rejected this browser's session.
export async function endRevokedSession(reason: unknown) {
  const parsed = endReasonSchema.safeParse(reason);
  const replaced = parsed.success && parsed.data === "replaced";
  await signOut({ redirectTo: replaced ? "/sign-in?reason=replaced" : "/sign-in" });
}
