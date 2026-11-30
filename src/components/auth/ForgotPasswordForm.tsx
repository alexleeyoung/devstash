"use client";

import { useActionState } from "react";

import { requestPasswordReset, type ForgotPasswordState } from "@/actions/auth";
import FormAlert from "@/components/auth/FormAlert";
import FormField from "@/components/auth/FormField";
import { Button } from "@/components/ui/button";

const INITIAL_STATE: ForgotPasswordState = { success: false };

export default function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(requestPasswordReset, INITIAL_STATE);

  if (state.success && state.message) {
    return <FormAlert variant="success">{state.message}</FormAlert>;
  }

  return (
    <form action={formAction} noValidate className="space-y-4">
      {state.error && <FormAlert variant="error">{state.error}</FormAlert>}
      <FormField name="email" label="Email" type="email" autoComplete="email" required />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Sending..." : "Send reset link"}
      </Button>
    </form>
  );
}
