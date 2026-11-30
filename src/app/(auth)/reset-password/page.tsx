import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";

import AuthCard from "@/components/auth/AuthCard";
import ResetPasswordForm, { ResetLinkError } from "@/components/auth/ResetPasswordForm";
import { RESET_LINK_ERRORS, checkPasswordResetToken } from "@/lib/password-reset";

export const metadata: Metadata = { title: "Reset password · DevStash" };

// Only checks the token (doesn't use it up), so email link scanners can't burn it.
async function ResetPasswordContent({ searchParams }: PageProps<"/reset-password">) {
  const { token } = await searchParams;
  if (typeof token !== "string" || !token) {
    return <ResetLinkError message={RESET_LINK_ERRORS.invalid} />;
  }
  const status = await checkPasswordResetToken(token);
  if (status !== "valid") {
    return <ResetLinkError message={RESET_LINK_ERRORS[status]} />;
  }
  return <ResetPasswordForm token={token} />;
}

export default function ResetPasswordPage(props: PageProps<"/reset-password">) {
  return (
    <AuthCard
      title="Choose a new password"
      description="Enter a new password for your DevStash account."
      footer={
        <>
          Remembered it?{" "}
          <Link href="/sign-in" className="font-medium text-foreground hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <Suspense fallback={<div className="h-52" />}>
        <ResetPasswordContent {...props} />
      </Suspense>
    </AuthCard>
  );
}
