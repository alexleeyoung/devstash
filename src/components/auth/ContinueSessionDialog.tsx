"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";

import { cancelTakeover, confirmTakeover, type TakeoverState } from "@/actions/session";
import FormAlert from "@/components/auth/FormAlert";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

interface ContinueSessionDialogProps {
  // null when the other device stopped being active after the sign-in.
  deviceName: string | null;
}

const INITIAL_STATE: TakeoverState = { success: false };

// Always open: the page exists only to answer this question, so Escape and
// backdrop clicks don't close it. Cancel is an explicit choice.
export default function ContinueSessionDialog({ deviceName }: ContinueSessionDialogProps) {
  const [state, confirmAction, confirming] = useActionState(confirmTakeover, INITIAL_STATE);

  return (
    <AlertDialog open>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Account already in use</AlertDialogTitle>
          <AlertDialogDescription>
            Your account is open on{" "}
            <span className="font-medium text-foreground">{deviceName ?? "another device"}</span>.
            Do you want to use it on this device instead? The other device will be logged out.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {state.error && <FormAlert variant="error">{state.error}</FormAlert>}
        <AlertDialogFooter>
          <form action={cancelTakeover}>
            <Button type="submit" variant="outline" className="w-full" disabled={confirming}>
              Cancel
            </Button>
          </form>
          <form action={confirmAction}>
            <Button type="submit" className="w-full" disabled={confirming}>
              {confirming && <Loader2 className="animate-spin" />}
              {confirming ? "Continuing..." : "Yes, continue here"}
            </Button>
          </form>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
