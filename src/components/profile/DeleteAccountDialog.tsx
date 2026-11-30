"use client";

import { useId, useState, useTransition } from "react";

import { deleteAccount } from "@/actions/profile";
import FormAlert from "@/components/auth/FormAlert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DELETE_CONFIRMATION } from "@/lib/validations/auth";

export default function DeleteAccountDialog() {
  const [error, setError] = useState<string>();
  const [confirmation, setConfirmation] = useState("");
  const [pending, startTransition] = useTransition();
  const inputId = useId();
  const confirmed = confirmation.trim() === DELETE_CONFIRMATION;

  function handleOpenChange(open: boolean) {
    if (!open) {
      setConfirmation("");
      setError(undefined);
    }
  }

  function handleDelete() {
    setError(undefined);
    startTransition(async () => {
      // On success the action signs out and redirects, so this only sees failures.
      const result = await deleteAccount(confirmation);
      if (!result.success) setError(result.error);
    });
  }

  return (
    <AlertDialog onOpenChange={handleOpenChange}>
      <AlertDialogTrigger render={<Button variant="destructive" />}>
        Delete account
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete your account?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently deletes your account, items and collections. This can&apos;t
            be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="grid gap-2">
          <Label htmlFor={inputId}>
            Type <span className="font-mono font-semibold">{DELETE_CONFIRMATION}</span> to
            confirm
          </Label>
          <Input
            id={inputId}
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            autoComplete="off"
            spellCheck={false}
            maxLength={32}
            disabled={pending}
          />
        </div>
        {error && <FormAlert variant="error">{error}</FormAlert>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={handleDelete}
            disabled={pending || !confirmed}
          >
            {pending ? "Deleting..." : "Delete account"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
