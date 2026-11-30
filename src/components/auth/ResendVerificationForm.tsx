"use client";

import { useActionState } from "react";

import { resendVerificationEmail, type ResendVerificationState } from "@/actions/auth";
import FormAlert from "@/components/auth/FormAlert";
import { Button } from "@/components/ui/button";

const INITIAL_STATE: ResendVerificationState = { success: false };

interface ResendVerificationFormProps {
  email: string;
  // "link" renders an inline "Didn't get the email? Resend it" line.
  appearance?: "button" | "link";
}

export default function ResendVerificationForm({
  email,
  appearance = "button",
}: ResendVerificationFormProps) {
  const [state, formAction, pending] = useActionState(resendVerificationEmail, INITIAL_STATE);

  if (state.success && state.message) {
    return <FormAlert variant="success">{state.message}</FormAlert>;
  }

  return (
    <form action={formAction} className="w-full space-y-2">
      <input type="hidden" name="email" value={email} />
      {state.error && <FormAlert variant="error">{state.error}</FormAlert>}
      {appearance === "link" ? (
        <p className="text-sm text-muted-foreground">
          Didn&apos;t get the email?{" "}
          <button
            type="submit"
            disabled={pending}
            className="font-medium text-foreground hover:underline disabled:opacity-50"
          >
            {pending ? "Sending..." : "Resend it"}
          </button>
        </p>
      ) : (
        <Button type="submit" variant="outline" className="w-full" disabled={pending}>
          {pending ? "Sending..." : "Resend verification email"}
        </Button>
      )}
    </form>
  );
}
