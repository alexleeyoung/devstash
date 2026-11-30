import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";

import AuthCard from "@/components/auth/AuthCard";
import FormAlert from "@/components/auth/FormAlert";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Verify email · DevStash" };

const ERRORS: Record<string, string> = {
  expired: "This verification link has expired.",
  invalid: "This verification link is invalid or has already been used.",
};

async function VerifyEmailError({ searchParams }: PageProps<"/verify-email">) {
  const { error } = await searchParams;
  const message = (typeof error === "string" && ERRORS[error]) || ERRORS.invalid;
  return <FormAlert variant="error">{message}</FormAlert>;
}

// Users land here when the link from /api/auth/verify-email can't be used.
export default function VerifyEmailPage(props: PageProps<"/verify-email">) {
  return (
    <AuthCard
      title="Verify your email"
      description="We couldn't confirm your email address."
      footer={
        <>
          Need an account?{" "}
          <Link href="/register" className="font-medium text-foreground hover:underline">
            Register
          </Link>
        </>
      }
    >
      <div className="space-y-4">
        <Suspense fallback={<div className="h-10" />}>
          <VerifyEmailError {...props} />
        </Suspense>
        <p className="text-sm text-muted-foreground">
          Sign in with your email and password to get a new verification link.
        </p>
        <Link href="/sign-in" className={buttonVariants({ size: "lg", className: "w-full" })}>
          Back to sign in
        </Link>
      </div>
    </AuthCard>
  );
}
