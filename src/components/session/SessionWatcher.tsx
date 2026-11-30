"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";

import { endRevokedSession } from "@/actions/session";
import type { SessionStatusResponse } from "@/app/api/session/status/route";
import { SESSION_REPLACED_MESSAGE } from "@/lib/session/messages";

const POLL_INTERVAL_MS = 15_000;

// Signs this browser out once its session is revoked, e.g. when the account is
// opened on another device. Polls only while the tab is visible (hidden tabs
// would keep the database awake) and checks again on focus / becoming visible.
// Server-side checks in auth() still apply if this never runs.
export default function SessionWatcher() {
  const endingRef = useRef(false);

  useEffect(() => {
    let controller: AbortController | null = null;

    async function check() {
      if (endingRef.current || document.visibilityState !== "visible") return;
      controller?.abort();
      controller = new AbortController();
      try {
        const response = await fetch("/api/session/status", {
          cache: "no-store",
          signal: controller.signal,
        });
        // Server errors never sign anyone out; the next check tries again.
        if (!response.ok) return;
        const status = (await response.json()) as SessionStatusResponse;
        if (status.valid || endingRef.current) return;

        endingRef.current = true;
        if (status.reason === "replaced") {
          toast.error(SESSION_REPLACED_MESSAGE);
        }
        await endRevokedSession(status.reason);
      } catch {
        // Network errors and aborted requests: try again on the next check.
      }
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") void check();
    }

    const interval = window.setInterval(check, POLL_INTERVAL_MS);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      controller?.abort();
    };
  }, []);

  return null;
}
