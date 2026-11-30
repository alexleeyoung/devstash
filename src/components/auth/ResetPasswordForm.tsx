"use client";

import { useActionState } from "react";
import Link from "next/link";

import { resetPassword, type ResetPasswordState } from "@/actions/auth";
import FormAlert from "@/components/auth/FormAlert";
import FormField from "@/components/auth/FormField";
import { Button, buttonVariants } from "@/components/ui/button";

const INITIAL_STATE: ResetPasswordState = { success: false };

interface ResetLinkErrorProps {
  message: string;
}

export function ResetLinkError({ message }: ResetLinkErrorProps) {
  return (
    <div className="space-y-4">
      <FormAlert variant="error">{message}</FormAlert>
      <Link href="/forgot-password" className={buttonVariants({ size: "lg", className: "w-full" })}>
        Request a new link
      </Link>
    </div>
  );
}

interface ResetPasswordFormProps {
  token: string;
}

export default function ResetPasswordForm({ token }: ResetPasswordFormProps) {
  const [state, formAction, pending] = useActionState(resetPassword, INITIAL_STATE);

  if (state.linkInvalid && state.error) {
    return <ResetLinkError message={state.error} />;
  }

  return (
    <form action={formAction} noValidate className="space-y-4">
      {state.error && <FormAlert variant="error">{state.error}</FormAlert>}
      <input type="hidden" name="token" value={token} />
      <FormField
        name="password"
        label="New password"
        type="password"
        autoComplete="new-password"
        error={state.fieldErrors?.password}
        required
      />
      <FormField
        name="confirmPassword"
        label="Confirm new password"
        type="password"
        autoComplete="new-password"
        error={state.fieldErrors?.confirmPassword}
        required
      />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Saving..." : "Reset password"}
      </Button>
    </form>
  );
}
