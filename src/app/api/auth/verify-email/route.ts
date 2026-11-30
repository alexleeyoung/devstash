import { NextResponse, type NextRequest } from "next/server";

import { verifyEmailToken, type VerifyEmailResult } from "@/lib/email-verification";

// Target of the link in the verification email.
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token");

  let result: VerifyEmailResult = "invalid";
  if (token) {
    try {
      result = await verifyEmailToken(token);
    } catch (error) {
      console.error("Email verification failed", error);
    }
  }

  const target =
    result === "verified" ? "/sign-in?verified=1" : `/verify-email?error=${result}`;
  return NextResponse.redirect(new URL(target, request.url));
}
