"use client";

import { useActionState } from "react";

import { changePassword, type ChangePasswordState } from "@/actions/profile";
import FormAlert from "@/components/auth/FormAlert";
import FormField from "@/components/auth/FormField";
import { Button } from "@/components/ui/button";

const INITIAL_STATE: ChangePasswordState = { success: false };

export default function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState(changePassword, INITIAL_STATE);

  return (
    <form action={formAction} noValidate className="max-w-sm space-y-4">
      {state.error && <FormAlert variant="error">{state.error}</FormAlert>}
      {state.message && <FormAlert variant="success">{state.message}</FormAlert>}
      <FormField
        name="currentPassword"
        label="Current password"
        type="password"
        autoComplete="current-password"
        error={state.fieldErrors?.currentPassword}
        required
      />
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
      <Button type="submit" disabled={pending}>
        {pending ? "Saving..." : "Change password"}
      </Button>
    </form>
  );
}
