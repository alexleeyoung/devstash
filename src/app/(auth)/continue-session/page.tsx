import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";

import AuthCard from "@/components/auth/AuthCard";
import ContinueSessionDialog from "@/components/auth/ContinueSessionDialog";
import FormAlert from "@/components/auth/FormAlert";
import { getActiveSession } from "@/lib/session/session-service";
import { getTakeoverUserId } from "@/lib/session/takeover";

export const metadata: Metadata = { title: "Continue on this device · DevStash" };

// Reads the pending_takeover cookie, so it renders at request time.
async function ContinueSessionContent() {
  const userId = await getTakeoverUserId();
  if (!userId) {
    return (
      <FormAlert variant="error">
        This sign-in request expired or was already used. Please sign in again.
      </FormAlert>
    );
  }
  const active = await getActiveSession(userId);
  return <ContinueSessionDialog deviceName={active?.deviceName ?? null} />;
}

export default function ContinueSessionPage() {
  return (
    <AuthCard
      title="Continue on this device?"
      description="Your account can be signed in on one device at a time."
      footer={
        <Link href="/sign-in" className="font-medium text-foreground hover:underline">
          Back to sign in
        </Link>
      }
    >
      <Suspense fallback={<div className="h-10" />}>
        <ContinueSessionContent />
      </Suspense>
    </AuthCard>
  );
}
