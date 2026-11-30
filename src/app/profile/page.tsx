import { Suspense } from "react";
import type { Metadata } from "next";

import ProfileContent, { ProfileContentSkeleton } from "@/components/profile/ProfileContent";

export const metadata: Metadata = { title: "Profile · DevStash" };

export default function ProfilePage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header>
        <h1 className="text-3xl font-semibold">Profile</h1>
        <p className="mt-1 text-muted-foreground">Your account, usage and settings</p>
      </header>

      {/* Reads the session cookie, so it streams at request time. */}
      <Suspense fallback={<ProfileContentSkeleton />}>
        <ProfileContent />
      </Suspense>
    </div>
  );
}
