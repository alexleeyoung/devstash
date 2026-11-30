import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { MailCheck } from "lucide-react";

import AuthCard from "@/components/auth/AuthCard";
import ResendVerificationForm from "@/components/auth/ResendVerificationForm";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Check your email · DevStash" };

async function SentTo({ searchParams }: PageProps<"/check-email">) {
  const { email } = await searchParams;
  return typeof email === "string" && email ? (
    <span className="font-medium text-foreground">{email}</span>
  ) : (
    "your email address"
  );
}

async function ResendLink({ searchParams }: PageProps<"/check-email">) {
  const { email } = await searchParams;
  return typeof email === "string" && email ? (
    <ResendVerificationForm email={email} appearance="link" />
  ) : null;
}

// Shown after registering, until the user clicks the link in the verification email.
export default function CheckEmailPage(props: PageProps<"/check-email">) {
  return (
    <AuthCard
      title="Check your email"
      description="One more step to finish creating your account."
      footer={
        <>
          Already verified?{" "}
          <Link href="/sign-in" className="font-medium text-foreground hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="flex size-14 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-400">
          <MailCheck className="size-7" />
        </div>
        <p className="text-sm text-muted-foreground">
          We sent a verification link to{" "}
          <Suspense fallback="your email address">
            <SentTo {...props} />
          </Suspense>
          . Click the link in the email to verify your address, then sign in.
        </p>
        <p className="text-xs text-muted-foreground">
          The link expires in 24 hours. Can&apos;t find it? Check your spam folder.
        </p>
        <Suspense fallback={null}>
          <ResendLink {...props} />
        </Suspense>
        <Link href="/sign-in" className={buttonVariants({ size: "lg", className: "w-full" })}>
          Go to sign in
        </Link>
      </div>
    </AuthCard>
  );
}
