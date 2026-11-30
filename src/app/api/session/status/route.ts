import { NextResponse, connection } from "next/server";

import { auth } from "@/auth";
import type { SessionRevokedReason } from "@/generated/prisma/client";
import { getDeviceId } from "@/lib/session/device";
import { getDeviceRevokedReason } from "@/lib/session/session-service";

export interface SessionStatusResponse {
  valid: boolean;
  reason: SessionRevokedReason | null;
}

function respond(body: SessionStatusResponse, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

// Polled by SessionWatcher. auth() runs the jwt callback, which validates the
// device session and refreshes lastSeenAt; once it rejects the token, the device
// cookie tells why (e.g. "replaced" when the account was opened elsewhere).
export async function GET() {
  // Always per request; without this the build tries to prerender the handler.
  await connection();
  try {
    const session = await auth();
    if (session?.user?.id) {
      return respond({ valid: true, reason: null });
    }
    const deviceId = await getDeviceId();
    const reason = deviceId ? await getDeviceRevokedReason(deviceId) : null;
    return respond({ valid: false, reason });
  } catch (error) {
    // The watcher ignores errors, so a database hiccup never signs anyone out.
    console.error("Checking the session status failed", error);
    return NextResponse.json({ error: "Session check failed" }, { status: 500 });
  }
}
