import { connection } from "next/server";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { getDeviceId } from "@/lib/session/device";
import { getDeviceRevokedReason } from "@/lib/session/session-service";

// Server-side check for the signed-in pages. The proxy only sees the JWT cookie,
// so a revoked session would still get through it; auth() runs the jwt callback,
// which rejects revoked sessions. Rendered inside <Suspense> so the shell stays
// prerendered.
export default async function SessionGuard() {
  await connection();
  const session = await auth();
  if (session?.user?.id) {
    return null;
  }
  const deviceId = await getDeviceId();
  const reason = deviceId ? await getDeviceRevokedReason(deviceId) : null;
  redirect(reason === "replaced" ? "/sign-in?reason=replaced" : "/sign-in");
}
