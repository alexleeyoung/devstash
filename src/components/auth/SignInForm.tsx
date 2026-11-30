"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { GitBranch } from "lucide-react";

import {
  signInWithCredentials,
  signInWithGitHub,
  type SignInState,
} from "@/actions/auth";
import FormAlert from "@/components/auth/FormAlert";
import FormField from "@/components/auth/FormField";
import ResendVerificationForm from "@/components/auth/ResendVerificationForm";
import { Button } from "@/components/ui/button";
import { SESSION_REPLACED_MESSAGE } from "@/lib/session/messages";

const INITIAL_STATE: SignInState = { success: false };

// Errors Auth.js puts in ?error= when it sends users back to the sign-in page.
const URL_ERRORS: Record<string, string> = {
  OAuthAccountNotLinked:
    "This email is already registered with a different sign-in method.",
  AccessDenied: "Access denied.",
};
const DEFAULT_URL_ERROR = "Sign-in failed. Please try again.";

export default function SignInForm() {
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") ?? "/dashboard";
  const urlError = searchParams.get("error");
  const verified = searchParams.get("verified") === "1";
  const passwordReset = searchParams.get("reset") === "1";
  const sessionReplaced = searchParams.get("reason") === "replaced";

  const [state, formAction, pending] = useActionState(
    signInWithCredentials,
    INITIAL_STATE,
  );

  const error = state.error ?? (urlError ? (URL_ERRORS[urlError] ?? DEFAULT_URL_ERROR) : undefined);

  return (
    <div className="space-y-4">
      {verified && !error && (
        <FormAlert variant="success">Email verified. Sign in to continue.</FormAlert>
      )}
      {passwordReset && !error && (
        <FormAlert variant="success">Password updated. Sign in with your new password.</FormAlert>
      )}
      {sessionReplaced && !error && (
        <FormAlert variant="error">{`${SESSION_REPLACED_MESSAGE} You were signed out here.`}</FormAlert>
      )}
      {error && <FormAlert variant="error">{error}</FormAlert>}
      {state.unverified && state.email && <ResendVerificationForm email={state.email} />}

      <form action={formAction} noValidate className="space-y-4">
        <input type="hidden" name="callbackUrl" value={callbackUrl} />
        <FormField
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
          defaultValue={state.email}
          error={state.fieldErrors?.email}
          required
        />
        <FormField
          name="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          error={state.fieldErrors?.password}
          required
        />
        <div className="-mt-2 flex justify-end">
          <Link
            href="/forgot-password"
            className="text-xs text-muted-foreground hover:text-foreground hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? "Signing in..." : "Sign in"}
        </Button>
      </form>

      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>

      <form action={signInWithGitHub}>
        <input type="hidden" name="callbackUrl" value={callbackUrl} />
        <Button type="submit" variant="outline" size="lg" className="w-full">
          <GitBranch />
          Sign in with GitHub
        </Button>
      </form>
    </div>
  );
}
