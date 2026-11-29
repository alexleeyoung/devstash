import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";

import AuthCard from "@/components/auth/AuthCard";
import SignInForm from "@/components/auth/SignInForm";

export const metadata: Metadata = { title: "Sign in · DevStash" };

export default function SignInPage() {
  return (
    <AuthCard
      title="Sign in to DevStash"
      description="Welcome back. Sign in to reach your stash."
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link href="/register" className="font-medium text-foreground hover:underline">
            Register
          </Link>
        </>
      }
    >
      {/* The form reads the query string (callbackUrl, error), so it renders at request time. */}
      <Suspense fallback={<div className="h-72" />}>
        <SignInForm />
      </Suspense>
    </AuthCard>
  );
}
